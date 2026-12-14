# Performance review for the Web port

[Web handoff](web-redesign.md) · [Measurement script](../../tests/measure_preview.py) · [Setup](../../README.md#verify-the-reference)

Preserve the target application's existing loader and cache boundaries while comparing the new UI. Keep the first visual change small enough to measure separately. A faster server response alone cannot explain a slow animation or a delayed input.

## Reproduce the sample baseline

Run `python tests/measure_preview.py` in the prepared preview environment. The script uses Django's in-process test client with one warm-up and the median of 21 requests per route. These numbers are one local run with Django 6.0.3 and fictional fixtures. They exclude network transfer, static resources, report JSON, browser rendering, authentication and tool execution. Do not infer a meaningful patch-version performance difference from this sample.

| Response | HTML bytes | 3.13.3 median ms | 3.13.15 median ms |
| --- | ---: | ---: | ---: |
| Login | 9,154 | 1.06 | 1.04 |
| Analyst Tools | 34,254 | 3.24 | 3.12 |
| My teams | 24,731 | 1.54 | 1.58 |
| Admin Tools | 92,042 | 6.37 | 6.54 |
| Analytics | 56,888 | 2.16 | 2.25 |
| Audit Log | 56,882 | 2.13 | 2.21 |
| Users | 246,354 | 10.81 | 10.94 |

Users has the largest initial HTML response. Compare server paging and on-demand profile details at representative directory sizes. Measure the generated history request separately from report HTML. The preview loads it for administration and reuses a deterministic payload. Use scoped queries in the target.

## Inspect before changing

| Area | What the sample shows | What to establish in the target |
| --- | --- | --- |
| Lazy loading | An empty dialog receives content on open. Report history loads separately. | Trace first and repeat open, loading state, dismissal during fetch, cancellation, stale response, failure and retry. Retain existing loaders. |
| Caching | Compiled templates and synthetic history are reused. Sample edits live in temporary per-browser state. | Identify cache owner, key, scope, lifetime and invalidation. Test a role removal across tabs, instances and warm caches. Keep private responses isolated. |
| Type checking | The reference uses plain JavaScript. | Inspect the current build and contracts. If mismatches are recurring, pilot checks on a single boundary before considering broader change. |
| Web Workers | The automated checks exercise route simulation and desktop UI. | Profile long tasks, drawing and heavy calculations separately. Test a worker only for measured blocking work. Compare serialization, latency, resource use and fallback. |
| End-to-end timing | The local script measures server rendering only. | Capture cold and warm sign-in to usable page, search to visible result, click to interactive tool and run to rendered result. Separate query, service wait, transfer and main-thread time. |

## Comparison record

Use the same data scale, role, build flags, viewport and device for both runs. Record revision, environment, interpreter, browser, sample count, median, tail latency where the sample supports it, bytes, error rate and the agreed acceptable change. Keep evidence private.

1. Measure Login at first load, refresh and after a background tab returns. Ensure the globe resumes after refresh, static imports resolve and hidden pages stop unnecessary drawing.
2. Measure a fast tool, a heavier tool and an app. Compare the live Binary ocean, Still and standard dialog opening. Check latency during search and a no-match recovery at 960 and 2560 pixels wide.
3. Repeat on an approved test deployment with representative worker counts, CPU and memory limits. Identify the actual build. Keep browser automation on a workstation or approved runner.
4. Record each regression with its cause or remaining uncertainty. Verify a reversible fallback such as standard modal opening. Recheck authorization and functional parity after cache or loading changes.
