export function quickstart(codeBlock: (s: string) => string) {
  return `<section class="band" id="try-it">
  <h2>Install Reel Studio</h2>
  <p>Install Node 24 LTS (24.15 or newer), FFmpeg, FFprobe and Chrome. Download or clone the repository.</p>
  ${codeBlock("git clone https://github.com/mohitkale/reel-studio.git\ncd reel-studio")}
  <p>Open <strong>Start Reel Studio.command</strong> on macOS or <strong>Start Reel Studio.cmd</strong> on Windows. On Linux run <code>node scripts/launcher.mjs</code>. Check the setup prompts and leave the window open. Initial downloads take time.</p>
  <p>Choose a <strong>Local example</strong>, change the <strong>Opening line</strong> and select <strong>Play preview</strong>. Choose <strong>Export sample MP4</strong> to render locally. Find it again by title in <strong>Library</strong>.</p>
  <p>Examples and scripts work offline after setup. Choose <strong>Use my words</strong> to paste your own script. Starting from an idea needs a writer. No account or API key is needed for the sample.</p>
  <p><a href="docs/GETTING_STARTED.html">Getting started and developer setup</a> · <a href="docs/SERIES.html">Series</a> · <a href="docs/CLI.html">CLI</a> · <a href="mcp.html">MCP</a></p>
</section>`;
}
