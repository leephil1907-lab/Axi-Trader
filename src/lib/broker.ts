/**
 * Broker execution gateway.
 *
 * This is the ONLY place an order may become a real position. It talks to an
 * external broker/execution service over HTTP; the platform never fabricates a
 * fill, an entry price or a P&L number locally.
 *
 * Required configuration (see .env.example):
 *   BROKER_EXECUTION_URL  base URL of the execution service
 *   BROKER_API_KEY        API key sent as x-api-key
 *   BROKER_API_SECRET     HMAC-SHA256 signing secret
 *
 * Expected request contract (POST {BROKER_EXECUTION_URL}/orders):
 *   { accountLogin, symbol, side, volume, stopLoss?, takeProfit?, clientOrderId }
 * Expected response body:
 *   { orderId, status: "filled", filledPrice, filledVolume, executedAt }
 *
 * Without configuration every call fails closed with EXECUTION_GATEWAY_NOT_CONFIGURED.
 */

import { createHmac } from "crypto";

export type OrderRequest = {
  accountLogin: string;
  symbol: string;
  side: "buy" | "sell";
  volume: number;
  stopLoss: number | null;
  takeProfit: number | null;
  clientOrderId: string;
};

export type OrderFill = {
  orderId: string;
  filledPrice: number;
  filledVolume: number;
  executedAt: string;
};

export type ExecutionOutcome =
  | { ok: true; fill: OrderFill }
  | { ok: false; code: "EXECUTION_GATEWAY_NOT_CONFIGURED" | "BROKER_REJECTED" | "BROKER_UNAVAILABLE"; message: string; retryable: boolean };

const TIMEOUT_MS = 15_000;

export function executionConfigured(): boolean {
  const url = process.env.BROKER_EXECUTION_URL;
  return Boolean(url && /^https?:\/\//.test(url));
}

export async function submitOrder(order: OrderRequest): Promise<ExecutionOutcome> {
  const url = process.env.BROKER_EXECUTION_URL;
  const apiKey = process.env.BROKER_API_KEY;
  const secret = process.env.BROKER_API_SECRET;

  if (!url || !/^https?:\/\//.test(url)) {
    return {
      ok: false,
      code: "EXECUTION_GATEWAY_NOT_CONFIGURED",
      message: "Trading execution is not enabled for this deployment.",
      retryable: false,
    };
  }
  if (!apiKey || !secret) {
    return {
      ok: false,
      code: "EXECUTION_GATEWAY_NOT_CONFIGURED",
      message: "Broker credentials are not configured; orders cannot be executed.",
      retryable: false,
    };
  }

  const endpoint = `${url.replace(/\/+$/, "")}/orders`;
  const body = JSON.stringify(order);
  const signature = createHmac("sha256", secret).update(body).digest("hex");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "x-signature": signature,
      },
      body,
      signal: controller.signal,
      cache: "no-store",
    });

    if (res.status === 429 || res.status >= 500) {
      return { ok: false, code: "BROKER_UNAVAILABLE", message: "The broker is temporarily unavailable. The order was not executed.", retryable: true };
    }
    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      return {
        ok: false,
        code: "BROKER_REJECTED",
        message: detail.slice(0, 300) || `The broker rejected the order (HTTP ${res.status}).`,
        retryable: false,
      };
    }

    const json = await res.json();
    const filledPrice = Number(json?.filledPrice ?? json?.price);
    const filledVolume = Number(json?.filledVolume ?? json?.volume ?? order.volume);
    if (!Number.isFinite(filledPrice) || filledPrice <= 0 || String(json?.status || "").toLowerCase() !== "filled") {
      return { ok: false, code: "BROKER_REJECTED", message: "The broker did not confirm a fill, so no position was opened.", retryable: false };
    }

    return {
      ok: true,
      fill: {
        orderId: String(json?.orderId ?? json?.id ?? order.clientOrderId).slice(0, 120),
        filledPrice,
        filledVolume: Number.isFinite(filledVolume) && filledVolume > 0 ? filledVolume : order.volume,
        executedAt: json?.executedAt ? String(json.executedAt) : new Date().toISOString(),
      },
    };
  } catch (error) {
    const aborted = error instanceof Error && error.name === "AbortError";
    return {
      ok: false,
      code: "BROKER_UNAVAILABLE",
      message: aborted ? "The broker did not respond in time. The order was not executed." : "Could not reach the broker. The order was not executed.",
      retryable: true,
    };
  } finally {
    clearTimeout(timer);
  }
}
