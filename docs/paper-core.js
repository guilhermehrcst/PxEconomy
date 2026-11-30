/**
 * Pure paper-trading accounting. All ledger amounts are integer BRL cents.
 * Storage format intentionally remains compatible with the original v0.2 app.
 */
export const COMPANIES = Object.freeze({
  PETR4: "Petrobras",
  VALE3: "Vale",
  ITUB4: "Itaú Unibanco",
  MGLU3: "Magazine Luiza",
});

export const SYMBOLS = Object.freeze(Object.keys(COMPANIES));
export const INITIAL = 10_000_000;
export const STORAGE_KEY = "pxeconomy.paper.v1";
export const MAX_ORDERS = 2_000;
export const MAX_BALANCE = 10_000_000_000_000;

const MAX_QUANTITY = 1_000_000;
const MAX_PRICE = 100_000_000;
const MAX_TIME = 8_640_000_000_000_000;
const CLOCK_TOLERANCE = 5 * 60_000;
const MAX_RECEIVED_AGE = 15 * 60_000;
const MAX_QUOTE_AGE = 7 * 86_400_000;

export function isInt(value, minimum, maximum) {
  return Number.isSafeInteger(value) && value >= minimum && value <= maximum;
}

export function validSymbol(symbol) {
  return typeof symbol === "string" && Object.prototype.hasOwnProperty.call(COMPANIES, symbol);
}

/** Convert a source timestamp (seconds, milliseconds or date string) to ms. */
export function epoch(value) {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value < 1e12 ? value * 1000 : value;
  }
  return typeof value === "string" && value.trim() ? Date.parse(value) : NaN;
}

/** Invalid, non-numeric and non-positive prices cannot enter the ledger. */
export function priceCents(value) {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) return null;
  const cents = Math.round(value * 100);
  return isInt(cents, 1, MAX_PRICE) ? cents : null;
}

function basisPortion(cost, quantity, totalQuantity) {
  // Allocate cost to the nearest cent without floating-point intermediate math.
  // The remaining position retains any residual cents; closing it consumes all.
  return Number(
    (BigInt(cost) * BigInt(quantity) + BigInt(Math.floor(totalQuantity / 2))) /
      BigInt(totalQuantity),
  );
}

/**
 * Replay the existing append-only order array; never mutate its records.
 * Returns { cash, positions: { [symbol]: { qty, cost } }, realized } in cents.
 * The historical quote age is validated at order submission, not on replay.
 */
export function replay(orders) {
  if (!Array.isArray(orders) || orders.length > MAX_ORDERS) {
    throw new Error("Histórico inválido.");
  }

  let cash = INITIAL;
  let realized = 0;
  const positions = Object.create(null);

  for (const order of orders) {
    if (
      !order ||
      !validSymbol(order.symbol) ||
      !["buy", "sell"].includes(order.side) ||
      !isInt(order.qty, 1, MAX_QUANTITY) ||
      !isInt(order.price, 1, MAX_PRICE) ||
      !isInt(order.at, 1, MAX_TIME) ||
      !isInt(order.quoteAt, 1, Math.min(MAX_TIME, order.at + CLOCK_TOLERANCE))
    ) {
      throw new Error("Operação inválida.");
    }

    const total = order.qty * order.price;
    if (!isInt(total, 1, MAX_BALANCE)) throw new Error("Valor inválido.");
    const position = positions[order.symbol] || { qty: 0, cost: 0 };

    if (order.side === "buy") {
      if (total > cash || position.qty + order.qty > MAX_QUANTITY) {
        throw new Error("Saldo ou limite de posição insuficiente.");
      }
      cash -= total;
      position.qty += order.qty;
      position.cost += total;
      positions[order.symbol] = position;
    } else {
      if (order.qty > position.qty) {
        throw new Error("Quantidade em carteira insuficiente.");
      }
      const basis = basisPortion(position.cost, order.qty, position.qty);
      cash += total;
      realized += total - basis;
      position.qty -= order.qty;
      position.cost -= basis;
      if (position.qty) positions[order.symbol] = position;
      else delete positions[order.symbol];
    }

    if (
      !isInt(cash, 0, MAX_BALANCE) ||
      !Number.isSafeInteger(realized) ||
      !isInt(position.cost, 0, MAX_BALANCE)
    ) {
      throw new Error("Limite da simulação excedido.");
    }
  }

  return { cash, positions, realized };
}

/** The simulator may use a recent fetch of a market close up to seven days old. */
export function usable(quote, now = Date.now()) {
  if (
    !quote ||
    !validSymbol(quote.symbol) ||
    !isInt(quote.price, 1, MAX_PRICE) ||
    !isInt(quote.at, 1, MAX_TIME) ||
    !isInt(quote.receivedAt, 1, MAX_TIME) ||
    !isInt(now, 1, MAX_TIME)
  ) {
    return false;
  }
  const receivedAge = now - quote.receivedAt;
  const quoteAge = now - quote.at;
  return (
    receivedAge >= -CLOCK_TOLERANCE && receivedAge <= MAX_RECEIVED_AGE &&
    quoteAge >= -CLOCK_TOLERANCE && quoteAge <= MAX_QUOTE_AGE
  );
}

/** Gordon growth FCFE example. Values are BRL per share; rates use percentage units. */
export function calculateValuation({ fcfe, price, growth, discount } = {}) {
  if (
    ![fcfe, price, growth, discount].every(Number.isFinite) ||
    fcfe <= 0 || price <= 0 || growth <= -100 || discount <= growth
  ) {
    throw new Error("O custo de capital deve superar o crescimento perpétuo; preços e fluxos devem ser positivos.");
  }
  const value = (fcfe * (1 + growth / 100)) / ((discount - growth) / 100);
  const margin = (1 - price / value) * 100;
  if (!Number.isFinite(value) || !Number.isFinite(margin)) {
    throw new Error("Parâmetros inválidos.");
  }
  return { value, margin };
}
