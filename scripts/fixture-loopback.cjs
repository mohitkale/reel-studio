// Preloaded only by the isolated proof. Also covers Node fetch and child workers.
const { Socket } = process.getBuiltinModule("node:net");
const connect = Socket.prototype.connect;
Socket.prototype.connect = function (...args) {
  const first = Array.isArray(args[0]) ? args[0][0] : args[0];
  const host =
    typeof first === "object"
      ? first.host
      : typeof first === "number"
        ? args[1]
        : undefined;
  if (
    typeof host === "string" &&
    !["localhost", "127.0.0.1", "::1"].includes(host)
  )
    throw Error("Offline fixture blocked " + host);
  return connect.apply(this, args);
};
