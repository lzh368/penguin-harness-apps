# PyBot Self-Evolution Workbench (`@penguinharness/pybot-workbench`)

A PenguinHarness App Center workbench for building, inspecting, and iteratively self-evolving **pure-Python standard-library rule-based chatbots** (inspired by Hugging Face's [PyBot](https://github.com/huggingface/pybot)), without neural network weights or external LLM inference at chat time.

## Features

1. **Modular Pure-Python Rule Runtime (`observe → respond → arbiter`)**
   - Dialogue inference runs locally in milliseconds using Python standard library rules only.
   - Supports the 3-phase modular architecture (`understanding/`, `memory/`, `knowledge/`, `compose/`, `modules/*.py`, `arbiter.py`) with isolated per-module execution and automatic crash containment.
   - Initializes a bilingual (Chinese + English) starter bot or imports/exports PyBot-compatible rule packages (`.zip` or file list, supporting both native `modules/` and upstream `bot/modules/` layouts).
2. **Split-Pane Live Chat & White-Box Trace Inspector**
   - Left pane: multi-turn local chat with `/reset`, per-turn latency badge, winning module badge, and one-click **Evolve this rule** feedback.
   - Right pane: inspect memory diffs (`observe`), all competing module candidates (`respond`), `arbiter` selection reasoning, matched Python source lines, module editor, and unit test runner.
3. **Agent-Driven RSI Self-Evolution Closed Loop**
   - Connects to PenguinHarness Agents (`WorkbenchHost.createSession` / `run`) for single-turn bad-case repair and multi-round batch evolution on the bundled 60-prompt bilingual evaluation suite (or custom JSON suites).
   - Enforces a strict **AST Pure-Stdlib Gate** (blocks non-stdlib imports, `eval`/`exec`, network/shell calls), **Unittest Regression Gate**, and **LLM Judge comparison** before atomically hot-reloading accepted rule updates.
   - Tracks and exports round-by-round progression of module count, rule count, unit test pass rate, evaluation pass rate, and judge win rate.

## Requirements & Data Boundary

- **Host requirement**: Python 3.8+ (`python3`, `python`, or `py -3`) available on the PenguinHarness host `PATH`. No third-party Python packages are required — bot execution uses only the Python standard library.
- **Zero-LLM local chat**: Every chat turn executes locally in an isolated Python subprocess (`-I -B -X utf8`) with no network, shell, or neural-network dependencies.
- **Agent evolution boundary**: Clicking **Evolve this rule** or **Start Batch Evolution** sends failing prompt cases and relevant bot source files to the Agent attached to this workbench (in `deny-all` tool mode) to propose pure-Python rule patches and unit tests. The AST pure-stdlib verifier is a defense-in-depth guardrail enforcing standard-library rules rather than an OS-level hostile-code sandbox.
- **License**: Apache-2.0, see [LICENSE](LICENSE).

## Verification

From the repository root:

```bash
npm test
npm run typecheck
npm run format:check
npm run release:check
```
