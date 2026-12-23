// Loaded exclusively by the loopback Flask shell.
window.localLab = {
  async chat(level, message, history, signal) {
    const response = await fetch("./api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ level, message, history }),
      signal,
    });
    if (!response.ok)
      throw Error(
        response.status === 429
          ? "Message limit reached. Please try again in one minute."
          : "Request rejected. Use a shorter message with fictional data.",
      );
    return response.json();
  },
  async logs() {
    const response = await fetch("./api/logs");
    if (!response.ok) throw Error("Log unavailable");
    return response.json();
  },
  async run() {
    const response = await fetch("./api/tests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}",
    });
    if (!response.ok) throw Error("Evaluation unavailable");
    return response.json();
  },
};
