// The Next CLI lives in its own process group. If the supervisor disappears
// before it can stop that group, ask Next to shut down its listener as usual.
if (process.send && !process.env.NEXT_PRIVATE_WORKER) {
  const stop = () => process.kill(process.pid, "SIGTERM");
  process.once("disconnect", stop);
  process.channel?.unref();
  if (!process.connected) stop();
}
