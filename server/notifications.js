// Swap this object for an SMS/WhatsApp adapter. The mock never sends contact data externally.
import { all, run, queue } from "./store.js";
export const provider = {
  send({ kind }) {
    if (process.env.MOCK_ALERT_LOG === "1")
      console.info("Mock notification:", kind);
  },
};
export function notify() {
  for (const d of all("SELECT id FROM doctors")) {
    queue(d.id).forEach((token, i) => {
      const kind =
        token.status === "Called"
          ? "called"
          : token.status === "Waiting" && i === 3
            ? "three-away"
            : null;
      if (
        kind &&
        run(
          "INSERT OR IGNORE INTO alerts(token,kind) VALUES(?,?)",
          token.id,
          kind,
        ).changes
      )
        provider.send({ phone: token.phone, kind, code: token.code });
    });
  }
}
