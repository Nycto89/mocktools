# Rendering tests

For the visual comparison, follow the [manual test steps](../../docs/handoff/rendering/README.md#run-the-comparison). **No automated tooling is needed to view it.** The [detail page](../render_check/detail.html) opens from disk. The profiler uses the normal preview Python environment.

## Which build is running?

| Start from the repository root | Fixtures served in timed and remote comparisons |
| --- | --- |
| `python tests/profile_render.py` | Baseline uses the regular preview files under [static](../../static/). |
| `python tests/profile_render.py --candidate` | Candidate uses the [three trial modules](candidate/static/) for timing, wireframe clipping and waves. |

Each process loads its assets at startup. Stop it with Ctrl+C before switching on the same port. Open [the check](http://127.0.0.1:8765/) and verify the build in the header and results. **Detail & speed** uses the same new standalone HTML under either build. Neither command updates the normal Django site. No Git history is needed.

## Numerical and fixture tests

Use the preview Python environment for pytest and a recent Node release with ES module support for JavaScript. Run commands from the clone root. The numerical tests use only Node and the files in this checkout.

```powershell
python -m pytest tests/test_render_audit.py -q
node tests/render_audit/clock.mjs
node --test tests/render_audit/wire.test.cjs
node tests/render_audit/crests.cjs
```

Use `node tests/render_audit/clock.mjs --json` to reproduce the [clock data](../../docs/handoff/rendering/results/comparison.json). The tests replay browser timestamps, sweep the wireframe across the visible hemisphere and compare floating-point inputs to the wave renderer. They do not measure a remote display.

## Browser tests

Use an approved Node Playwright installation with Chromium. Alternatively, set `CHROME_PATH` to a compatible installed Chrome executable. Run the following in a second terminal with the candidate profiler running. Adjust the URL if using a different loopback port.

```powershell
$url = "http://127.0.0.1:8765"
node tests/render_audit/detail.cjs $url
node tests/render_audit/profile.cjs $url Candidate
node tests/render_audit/checks.cjs
node tests/render_audit/pace-test.cjs
node tests/renderers.cjs $url
node tests/remote.cjs $url
```

- `detail.cjs` tests the profiler link and bundled fonts, then the offline file at three widths and with WebGL2 disabled. Omit the URL for only the disk tests.
- `profile.cjs` checks the three served module bodies and seven-scene summary. Change the final argument to `Baseline` for the regular profiler.
- `checks.cjs` and `pace-test.cjs` run the offline file. They require WebGL2 for counters and the speed replay. Forced context loss also requires the browser test extension `WEBGL_lose_context`. A browser that blocks WebGL2 can still open the fallback comparison.
- `renderers.cjs` and `remote.cjs` check local fixtures, cancellation, renderer fallback, drag, search and dialog behavior.
- [Optional benchmark instructions](bench/README.md) cover layer isolation, encoded samples and Three.js. Only those specialized experiments need the extra dependencies.

The scripts perform local checks on fictional data. They leave display preferences and the baseline site unchanged. The [study](../../docs/handoff/rendering/README.md) gives test conditions, known limits and a worksheet for direct and remote review.
