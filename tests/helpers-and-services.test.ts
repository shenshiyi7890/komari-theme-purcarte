import test from "node:test";
import assert from "node:assert/strict";

import { formatBytes, formatPrice } from "../src/utils/formatHelper.js";
import { getOSImage, getOSName } from "../src/utils/osImageHelper.js";
import { WebSocketService } from "../src/services/api.js";

test("formatBytes handles invalid, negative, sub-byte, and huge values safely", () => {
  assert.equal(formatBytes(0), "0 B");
  assert.equal(formatBytes(0, true), "0 B/s");
  assert.equal(formatBytes(-100), "0 B");
  assert.equal(formatBytes(Number.NaN, true), "0 B/s");
  assert.equal(formatBytes(Number.POSITIVE_INFINITY), "0 B");
  assert.equal(formatBytes(0.5), "0.5 B");
  assert.equal(formatBytes(0.5, true), "0.5 B/s");
  assert.equal(formatBytes(1024), "1 KB");
  assert.equal(formatBytes(1024 ** 8, true).endsWith(" TB/s"), true);
});

test("osImageHelper resolves Astra PNG, Darwin macOS, QNAP, and avoids substring false positives", () => {
  assert.equal(getOSImage("Astra Linux 1.7"), "/assets/logo/os-astra.png");
  assert.equal(getOSName("Darwin 23.4.0 arm64"), "macOS");
  assert.equal(getOSImage("Darwin 23.4.0 arm64"), "/assets/logo/os-macos.svg");
  assert.equal(getOSName("Linux aarch64"), "Linux");
  assert.equal(getOSImage("Linux aarch64"), "/assets/logo/linux.svg");
  assert.equal(getOSName("Arch Linux"), "Arch Linux");
  assert.equal(getOSName("QNAP QTS 5.1"), "QNAP");
  assert.equal(getOSName("Microsoft Windows Server 2022"), "Windows");
});

test("WebSocketService.disconnect prevents automatic reconnection", async () => {
  const originalWebSocket = globalThis.WebSocket;
  let createdSockets = 0;

  class MockWebSocket {
    static OPEN = 1;
    static CLOSING = 2;
    static CLOSED = 3;
    readyState = 1;
    onopen: (() => void) | null = null;
    onmessage: ((event: { data: string }) => void) | null = null;
    onclose: (() => void) | null = null;
    onerror: ((error: unknown) => void) | null = null;
    constructor() {
      createdSockets += 1;
    }
    send() {}
    close() {
      this.readyState = MockWebSocket.CLOSED;
      this.onclose?.();
    }
  }

  Object.defineProperty(globalThis, "WebSocket", {
    configurable: true,
    writable: true,
    value: MockWebSocket,
  });

  try {
    const service = new WebSocketService("ws://example.test/api/clients");
    (service as unknown as { reconnectInterval: number }).reconnectInterval = 15;
    service.connect();
    assert.equal(createdSockets, 1);

    service.disconnect();
    await new Promise((resolve) => setTimeout(resolve, 40));
    assert.equal(createdSockets, 1);
  } finally {
    Object.defineProperty(globalThis, "WebSocket", {
      configurable: true,
      writable: true,
      value: originalWebSocket,
    });
  }
});

test("formatPrice formats 184-day billing cycle as half-year", () => {
  assert.equal(formatPrice(10, "$", 180), "$10.00/半年");
  assert.equal(formatPrice(10, "$", 184), "$10.00/半年");
  assert.equal(formatPrice(10, "$", 185), "$10.00/185天");
});