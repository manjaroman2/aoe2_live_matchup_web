import type { WsMessage } from "./ws.ts";

const MAX_MESSAGES = 500;

export class MessageList {
  private list: HTMLUListElement;
  private count = 0;

  constructor(listEl: HTMLUListElement) {
    this.list = listEl;
  }

  add(msg: WsMessage): void {
    const li = document.createElement("li");
    li.className = `message message--${msg.direction}`;

    const time = msg.timestamp.toLocaleTimeString(undefined, { hour12: false });
    li.innerHTML = `
      <span class="message__time">${time}</span>
      <span class="message__dir">${msg.direction === "in" ? "←" : "→"}</span>
      <span class="message__data">${escapeHtml(msg.data)}</span>
    `;

    this.list.appendChild(li);
    this.count++;

    // Trim oldest entries
    if (this.count > MAX_MESSAGES) {
      this.list.firstElementChild?.remove();
      this.count--;
    }

    // Auto-scroll to bottom
    this.list.scrollTop = this.list.scrollHeight;
  }

  clear(): void {
    this.list.innerHTML = "";
    this.count = 0;
  }
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
