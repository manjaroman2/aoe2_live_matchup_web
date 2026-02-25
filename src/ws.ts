export type WsStatus = "connecting" | "connected" | "disconnected" | "error";

export type WsMessage = {
  direction: "in" | "out";
  data: string;
  timestamp: Date;
};

export type WsEventMap = {
  status: (status: WsStatus) => void;
  message: (msg: WsMessage) => void;
};

type Listeners = {
  [K in keyof WsEventMap]: WsEventMap[K][];
};

export class WsClient {
  private socket: WebSocket | null = null;
  private listeners: Listeners = { status: [], message: [] };

  on<K extends keyof WsEventMap>(event: K, handler: WsEventMap[K]): () => void {
    (this.listeners[event] as WsEventMap[K][]).push(handler);
    return () => {
      (this.listeners[event] as WsEventMap[K][]) = (
        this.listeners[event] as WsEventMap[K][]
      ).filter((h) => h !== handler);
    };
  }

  private emit<K extends keyof WsEventMap>(event: K, ...args: Parameters<WsEventMap[K]>): void {
    for (const handler of this.listeners[event]) {
      (handler as (...a: Parameters<WsEventMap[K]>) => void)(...args);
    }
  }

  connect(url: string): void {
    if (this.socket) this.disconnect();

    this.emit("status", "connecting");
    const socket = new WebSocket(url);
    this.socket = socket;

    socket.addEventListener("open", () => {
      this.emit("status", "connected");
    });

    socket.addEventListener("message", (event: MessageEvent<unknown>) => {
      const data = typeof event.data === "string" ? event.data : JSON.stringify(event.data);
      this.emit("message", { direction: "in", data, timestamp: new Date() });
    });

    socket.addEventListener("close", () => {
      if (this.socket === socket) {
        this.socket = null;
        this.emit("status", "disconnected");
      }
    });

    socket.addEventListener("error", () => {
      this.emit("status", "error");
    });
  }

  send(data: string): void {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) {
      throw new Error("WebSocket is not connected");
    }
    this.socket.send(data);
    this.emit("message", { direction: "out", data, timestamp: new Date() });
  }

  disconnect(): void {
    if (this.socket) {
      this.socket.close();
      this.socket = null;
      this.emit("status", "disconnected");
    }
  }

  get status(): WsStatus {
    if (!this.socket) return "disconnected";
    switch (this.socket.readyState) {
      case WebSocket.CONNECTING: return "connecting";
      case WebSocket.OPEN:       return "connected";
      default:                   return "disconnected";
    }
  }
}
