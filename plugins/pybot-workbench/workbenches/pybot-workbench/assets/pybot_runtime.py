#!/usr/bin/env python3
"""Pure-Python standard-library runtime, AST safety verifier, and test runner for PyBot Workbench.

Communicates exclusively via UTF-8 JSON over stdin/stdout so it runs identically on Linux,
macOS, and Windows with zero third-party dependencies and zero LLM inference calls.
"""

from __future__ import annotations

import ast
import copy
import importlib.util
import inspect
import io
import json
import os
import re
import sys
import time
import traceback
import unittest
from pathlib import Path
from typing import Any

# Strict pure-stdlib allowlist for bot runtime code (no network, no shell, no filesystem I/O,
# no neural-network/LLM packages).
RUNTIME_STDLIB_ALLOWLIST = frozenset(
    {
        "bisect",
        "calendar",
        "collections",
        "copy",
        "dataclasses",
        "datetime",
        "decimal",
        "difflib",
        "enum",
        "fractions",
        "functools",
        "hashlib",
        "heapq",
        "itertools",
        "json",
        "math",
        "numbers",
        "operator",
        "random",
        "re",
        "statistics",
        "string",
        "textwrap",
        "time",
        "typing",
        "unicodedata",
        "__future__",
    }
)

# Test files may additionally import unittest; bot_dir and pkg_root are already on sys.path.
TEST_STDLIB_ALLOWLIST = RUNTIME_STDLIB_ALLOWLIST | frozenset({"unittest"})

FORBIDDEN_NAMES = frozenset(
    {
        "__builtins__",
        "__import__",
        "__loader__",
        "__spec__",
        "breakpoint",
        "compile",
        "delattr",
        "dir",
        "eval",
        "exec",
        "getattr",
        "globals",
        "input",
        "locals",
        "memoryview",
        "open",
        "setattr",
        "type",
        "vars",
    }
)

FORBIDDEN_ATTRS = frozenset(
    {
        "_os",
        "_sys",
        "ag_frame",
        "cr_frame",
        "f_back",
        "f_builtins",
        "f_globals",
        "f_locals",
        "gi_frame",
        "os",
        "popen",
        "sys",
        "system",
    }
)

RESERVED_STDLIB_NAMES: frozenset[str] = (
    frozenset(getattr(sys, "stdlib_module_names", ()))
    | frozenset(sys.builtin_module_names)
    | frozenset({"builtins", "ctypes", "http", "importlib", "os", "pathlib", "shutil", "socket", "subprocess", "sys", "urllib"})
)


def _detect_layout(bot_dir: Path) -> tuple[str, Path]:
    """Return (layout_kind, package_root) supporting both native and upstream huggingface/pybot trees."""
    if (bot_dir / "bot" / "modules").is_dir():
        return "pybot-compat", bot_dir / "bot"
    if (bot_dir / "modules").is_dir():
        return "native", bot_dir
    return "native", bot_dir


def _collect_internal_roots(bot_dir: Path, pkg_root: Path) -> set[str]:
    roots = {"bot", "understanding", "memory", "knowledge", "compose", "modules", "arbiter"}
    for base in (bot_dir, pkg_root):
        if not base.is_dir():
            continue
        for entry in base.iterdir():
            if entry.name.startswith(".") or entry.name == "__pycache__":
                continue
            cand = None
            if entry.is_dir() and (entry / "__init__.py").is_file():
                cand = entry.name
            elif entry.is_file() and entry.suffix == ".py":
                cand = entry.stem
            if cand and cand not in RESERVED_STDLIB_NAMES:
                roots.add(cand)
    return roots


def verify_ast_tree(bot_dir: Path, extra_files: dict[str, str] | None = None) -> dict[str, Any]:
    """Validate syntax and pure-Python stdlib constraints across all .py files."""
    _, pkg_root = _detect_layout(bot_dir)
    internal_roots = _collect_internal_roots(bot_dir, pkg_root)

    files_to_check: dict[str, str] = {}
    if bot_dir.is_dir():
        for path in sorted(bot_dir.rglob("*.py")):
            if "__pycache__" in path.parts:
                continue
            rel = path.relative_to(bot_dir).as_posix()
            try:
                files_to_check[rel] = path.read_text(encoding="utf-8")
            except Exception as exc:
                return {
                    "ok": False,
                    "checked_files": 0,
                    "violations": [{"file": rel, "line": 1, "message": f"Unreadable file: {exc}"}],
                }
    if extra_files:
        for rel, content in extra_files.items():
            norm = rel.replace("\\", "/").lstrip("./")
            if norm.endswith(".py"):
                files_to_check[norm] = content
                top = norm.split("/", 1)[0]
                cand = top[:-3] if top.endswith(".py") else top
                if cand and cand not in RESERVED_STDLIB_NAMES:
                    internal_roots.add(cand)

    violations: list[dict[str, Any]] = []
    for rel, source in sorted(files_to_check.items()):
        is_test = rel.startswith("tests/")
        allowlist = TEST_STDLIB_ALLOWLIST if is_test else RUNTIME_STDLIB_ALLOWLIST
        rel_depth = rel.count("/")
        try:
            tree = ast.parse(source, filename=rel)
        except SyntaxError as exc:
            violations.append(
                {
                    "file": rel,
                    "line": exc.lineno or 1,
                    "message": f"SyntaxError: {exc.msg}",
                }
            )
            continue

        for node in ast.walk(tree):
            if isinstance(node, ast.Import):
                for alias in node.names:
                    top_mod = alias.name.split(".", 1)[0]
                    if top_mod not in allowlist and top_mod not in internal_roots:
                        violations.append(
                            {
                                "file": rel,
                                "line": getattr(node, "lineno", 1),
                                "message": f"Disallowed import '{alias.name}' (pure stdlib rules only)",
                            }
                        )
            elif isinstance(node, ast.ImportFrom):
                if node.level and node.level > 0:
                    if node.level > rel_depth:
                        violations.append(
                            {
                                "file": rel,
                                "line": getattr(node, "lineno", 1),
                                "message": f"Relative import level {node.level} escapes bot root",
                            }
                        )
                    continue
                if node.module:
                    top_mod = node.module.split(".", 1)[0]
                    if top_mod not in allowlist and top_mod not in internal_roots:
                        violations.append(
                            {
                                "file": rel,
                                "line": getattr(node, "lineno", 1),
                                "message": f"Disallowed import from '{node.module}' (pure stdlib rules only)",
                            }
                        )
            elif isinstance(node, ast.Name) and node.id in FORBIDDEN_NAMES:
                violations.append(
                    {
                        "file": rel,
                        "line": getattr(node, "lineno", 1),
                        "message": f"Disallowed builtin or reflective name '{node.id}'",
                    }
                )
            elif isinstance(node, ast.Attribute):
                attr = node.attr
                if (attr.startswith("__") and attr.endswith("__")) or attr in FORBIDDEN_ATTRS:
                    violations.append(
                        {
                            "file": rel,
                            "line": getattr(node, "lineno", 1),
                            "message": f"Disallowed attribute access '.{attr}'",
                        }
                    )

    return {
        "ok": len(violations) == 0,
        "checked_files": len(files_to_check),
        "violations": violations,
    }


def _ensure_package(pkg_name: str, pkg_dir: Path) -> None:
    if pkg_name in sys.modules:
        return
    init_py = pkg_dir / "__init__.py"
    if init_py.is_file():
        spec = importlib.util.spec_from_file_location(
            pkg_name,
            str(init_py),
            submodule_search_locations=[str(pkg_dir)],
        )
        if spec is not None and spec.loader is not None:
            mod = importlib.util.module_from_spec(spec)
            sys.modules[pkg_name] = mod
            spec.loader.exec_module(mod)
            return
    import types
    pkg = types.ModuleType(pkg_name)
    pkg.__path__ = [str(pkg_dir)]
    pkg.__package__ = pkg_name
    sys.modules[pkg_name] = pkg


def _load_module_from_path(mod_name: str, file_path: Path, is_package: bool = False) -> Any:
    search_locs = [str(file_path.parent)] if is_package else None
    spec = importlib.util.spec_from_file_location(
        mod_name,
        str(file_path),
        submodule_search_locations=search_locs,
    )
    if spec is None or spec.loader is None:
        raise ImportError(f"Cannot load module from {file_path}")
    module = importlib.util.module_from_spec(spec)
    sys.modules[mod_name] = module
    spec.loader.exec_module(module)
    return module


def _prepare_import_paths(bot_dir: Path, pkg_root: Path) -> None:
    for p in (str(bot_dir), str(pkg_root)):
        if p not in sys.path:
            sys.path.insert(0, p)


def _load_optional_layer(pkg_root: Path, layer_name: str, pkg_prefix: str = "") -> Any | None:
    init_file = pkg_root / layer_name / "__init__.py"
    direct_file = pkg_root / f"{layer_name}.py"
    is_pkg = init_file.is_file()
    target = init_file if is_pkg else (direct_file if direct_file.is_file() else None)
    if target is None:
        return None
    full_name = f"{pkg_prefix}{layer_name}" if pkg_prefix else layer_name
    mod = _load_module_from_path(full_name, target, is_package=is_pkg)
    if pkg_prefix and layer_name not in sys.modules:
        sys.modules[layer_name] = mod
    return mod


def _discover_rule_module_files(pkg_root: Path) -> list[Path]:
    modules_dir = pkg_root / "modules"
    if not modules_dir.is_dir():
        return []
    result: list[Path] = []
    for path in sorted(modules_dir.glob("*.py")):
        if path.name in ("__init__.py", "arbiter.py"):
            continue
        result.append(path)
    return result


def _load_arbiter(pkg_root: Path) -> Any | None:
    for cand in (pkg_root / "arbiter.py", pkg_root / "modules" / "arbiter.py"):
        if cand.is_file():
            return _load_module_from_path("_pybot_arbiter", cand)
    return None


def _read_snippet(file_path: Path, line_no: int, radius: int = 6) -> dict[str, Any]:
    try:
        lines = file_path.read_text(encoding="utf-8").splitlines()
    except Exception:
        return {"start_line": 1, "highlight_line": line_no, "code": ""}
    if not lines:
        return {"start_line": 1, "highlight_line": 1, "code": ""}
    clamped = max(1, min(line_no, len(lines)))
    start = max(1, clamped - radius)
    end = min(len(lines), clamped + radius)
    snippet = "\n".join(lines[start - 1 : end])
    return {"start_line": start, "highlight_line": clamped, "code": snippet}


def _safe_float(val: Any, default: float) -> float:
    try:
        num = float(val)
        return num if num == num else default
    except (TypeError, ValueError):
        return default


def _to_json_safe(value: Any, depth: int = 0) -> Any:
    if depth > 12:
        return str(value)
    if value is None or isinstance(value, (bool, int, str)):
        return value
    if isinstance(value, float):
        return value if (value == value and value not in (float("inf"), float("-inf"))) else 0.0
    if isinstance(value, dict):
        return {str(k): _to_json_safe(v, depth + 1) for k, v in value.items()}
    if isinstance(value, (list, tuple, set)):
        return [_to_json_safe(v, depth + 1) for v in value]
    return str(value)


def _find_rule_line(file_path: Path, func: Any, rule_name: str | None) -> int:
    try:
        src_lines = file_path.read_text(encoding="utf-8").splitlines()
        if rule_name:
            needle_pat = re.compile(rf"""(['"]){re.escape(rule_name)}\1""")
            fallback_line = None
            for idx, line in enumerate(src_lines, start=1):
                if needle_pat.search(line):
                    if "make_candidate" in line or '"rule"' in line or "'rule'" in line:
                        return idx
                    if fallback_line is None:
                        fallback_line = idx
            if fallback_line is not None:
                return fallback_line
    except Exception:
        pass
    try:
        _, start_line = inspect.getsourcelines(func)
        return int(start_line)
    except Exception:
        return 1


def _normalize_candidates(
    raw: Any,
    module_name: str,
    rel_file: str,
    abs_file: Path,
    respond_fn: Any,
    latency_ms: float,
) -> list[dict[str, Any]]:
    if raw is None:
        return []
    if isinstance(raw, list):
        items = raw
    elif isinstance(raw, tuple) and raw and not isinstance(raw[0], str):
        items = list(raw)
    else:
        items = [raw]
    normalized: list[dict[str, Any]] = []
    for item in items:
        if item is None:
            continue
        if isinstance(item, str):
            text = item.strip()
            if not text:
                continue
            line_no = _find_rule_line(abs_file, respond_fn, None)
            normalized.append(
                {
                    "module": module_name,
                    "rule": f"{module_name}.respond",
                    "reply": text,
                    "priority": 50.0,
                    "confidence": 0.7,
                    "reason": "Direct string reply",
                    "source_file": rel_file,
                    "source_line": line_no,
                    "latency_ms": round(latency_ms, 3),
                }
            )
        elif isinstance(item, tuple) and len(item) >= 2 and isinstance(item[0], str):
            text = item[0].strip()
            if not text:
                continue
            prio = _safe_float(item[1], 50.0)
            rule = str(item[2]) if len(item) >= 3 and item[2] else f"{module_name}.respond"
            line_no = _find_rule_line(abs_file, respond_fn, rule)
            normalized.append(
                {
                    "module": module_name,
                    "rule": rule,
                    "reply": text,
                    "priority": prio,
                    "confidence": 0.75,
                    "reason": "Tuple candidate",
                    "source_file": rel_file,
                    "source_line": line_no,
                    "latency_ms": round(latency_ms, 3),
                }
            )
        elif isinstance(item, dict):
            text = str(item.get("reply") or item.get("text") or "").strip()
            if not text:
                continue
            rule = str(item.get("rule") or f"{module_name}.respond")
            explicit_line = item.get("source_line")
            line_no = (
                int(explicit_line)
                if isinstance(explicit_line, int) and explicit_line > 0
                else _find_rule_line(abs_file, respond_fn, rule)
            )
            normalized.append(
                {
                    "module": str(item.get("module") or module_name),
                    "rule": rule,
                    "reply": text,
                    "priority": _safe_float(item.get("priority"), 50.0),
                    "confidence": _safe_float(item.get("confidence"), 0.8),
                    "reason": str(item.get("reason") or ""),
                    "source_file": rel_file,
                    "source_line": line_no,
                    "latency_ms": round(latency_ms, 3),
                }
            )
    return normalized


def _call_with_arity(fn: Any, args: list[Any]) -> Any:
    try:
        sig = inspect.signature(fn)
        params = [
            p
            for p in sig.parameters.values()
            if p.kind in (inspect.Parameter.POSITIONAL_ONLY, inspect.Parameter.POSITIONAL_OR_KEYWORD)
        ]
        has_varargs = any(p.kind == inspect.Parameter.VAR_POSITIONAL for p in sig.parameters.values())
        if has_varargs:
            return fn(*args)
        return fn(*args[: len(params)])
    except (TypeError, ValueError):
        return fn(*args[:2])


def _default_arbiter_choose(
    candidates: list[dict[str, Any]], text: str, memory: dict[str, Any]
) -> tuple[dict[str, Any], str]:
    if not candidates:
        has_cjk = bool(re.search(r"[\u4e00-\u9fff]", text))
        fallback_reply = (
            "我目前还没有针对这类问题的纯 Python 规则。你可以点击「让 Agent 进化此规则」来为我补充新规则！"
            if has_cjk
            else "I do not have a pure-Python rule for that yet. Click 'Evolve this rule' to let the Agent add one!"
        )
        return (
            {
                "module": "builtin_fallback",
                "rule": "default_fallback",
                "reply": fallback_reply,
                "priority": 0,
                "confidence": 0.1,
                "reason": "No module proposed a candidate",
                "source_file": "",
                "source_line": 1,
                "latency_ms": 0.0,
            },
            "All rule modules stayed silent; used default fallback.",
        )

    recent_replies = {
        str(turn.get("bot", "")).strip()
        for turn in (memory.get("history") or [])[-4:]
        if isinstance(turn, dict)
    }

    def sort_key(cand: dict[str, Any]) -> tuple[float, float, str, str]:
        repeat_penalty = -5.0 if cand["reply"] in recent_replies else 0.0
        return (
            float(cand.get("priority", 0)) + repeat_penalty,
            float(cand.get("confidence", 0)),
            cand.get("module", ""),
            cand.get("rule", ""),
        )

    ranked = sorted(candidates, key=sort_key, reverse=True)
    winner = ranked[0]
    reason = (
        f"Selected '{winner['module']}.{winner['rule']}' "
        f"(priority={winner['priority']}, confidence={winner['confidence']}) "
        f"out of {len(candidates)} candidate(s)."
    )
    return winner, reason


def _compute_memory_diff(before: dict[str, Any], after: dict[str, Any]) -> list[dict[str, Any]]:
    diff: list[dict[str, Any]] = []
    keys = sorted(set(before.keys()) | set(after.keys()))
    for k in keys:
        if k == "history":
            continue
        if k not in before:
            diff.append({"key": k, "op": "added", "before": None, "after": after[k]})
        elif k not in after:
            diff.append({"key": k, "op": "removed", "before": before[k], "after": None})
        elif before[k] != after[k]:
            diff.append({"key": k, "op": "updated", "before": before[k], "after": after[k]})
    return diff


class LoadedBot:
    def __init__(self, bot_dir: Path) -> None:
        self.bot_dir = bot_dir.resolve()
        self.layout, self.pkg_root = _detect_layout(self.bot_dir)
        self.pkg_prefix = "bot." if self.layout == "pybot-compat" else ""
        _prepare_import_paths(self.bot_dir, self.pkg_root)
        if self.layout == "pybot-compat":
            _ensure_package("bot", self.pkg_root)
        modules_dir = self.pkg_root / "modules"
        if modules_dir.is_dir():
            _ensure_package(f"{self.pkg_prefix}modules", modules_dir)
            if self.pkg_prefix and "modules" not in sys.modules:
                sys.modules["modules"] = sys.modules[f"{self.pkg_prefix}modules"]
        self.errors: list[dict[str, str]] = []

        self.understanding = self._safe_load_layer("understanding")
        self.memory_layer = self._safe_load_layer("memory")
        self.knowledge = self._safe_load_layer("knowledge")
        self.compose = self._safe_load_layer("compose")
        self.arbiter = None
        try:
            self.arbiter = _load_arbiter(self.pkg_root)
        except Exception as exc:
            self.errors.append({"phase": "load", "module": "arbiter", "error": str(exc)})

        self.modules: list[tuple[str, Path, str, Any]] = []
        for path in _discover_rule_module_files(self.pkg_root):
            mod_name = path.stem
            rel = path.relative_to(self.bot_dir).as_posix()
            try:
                fq_name = f"{self.pkg_prefix}modules.{mod_name}"
                mod = _load_module_from_path(fq_name, path)
                self.modules.append((mod_name, path, rel, mod))
            except Exception as exc:
                self.errors.append({"phase": "load", "module": mod_name, "error": str(exc)})

    def _safe_load_layer(self, name: str) -> Any | None:
        try:
            return _load_optional_layer(self.pkg_root, name, self.pkg_prefix)
        except Exception as exc:
            self.errors.append({"phase": "load", "module": name, "error": str(exc)})
            return None

    def run_turn(self, text: str, memory: dict[str, Any] | None = None) -> dict[str, Any]:
        t_start = time.perf_counter()
        mem: dict[str, Any] = copy.deepcopy(memory) if isinstance(memory, dict) else {}
        mem.setdefault("turn", 0)
        mem.setdefault("facts", {})
        mem.setdefault("topics", [])
        mem.setdefault("history", [])
        mem["turn"] = int(mem.get("turn", 0)) + 1

        memory_before = copy.deepcopy(mem)
        turn_errors = list(self.errors)

        # Phase 1: observe(text, memory)
        t_obs0 = time.perf_counter()
        analysis: dict[str, Any] = {}
        if self.understanding is not None and hasattr(self.understanding, "analyze"):
            try:
                res = _call_with_arity(self.understanding.analyze, [text, mem])
                if isinstance(res, dict):
                    analysis = res
            except Exception as exc:
                turn_errors.append({"phase": "observe", "module": "understanding", "error": str(exc)})

        if self.memory_layer is not None:
            for fn_name in ("observe", "update_memory"):
                if hasattr(self.memory_layer, fn_name):
                    try:
                        _call_with_arity(getattr(self.memory_layer, fn_name), [text, mem, analysis])
                    except Exception as exc:
                        turn_errors.append({"phase": "observe", "module": f"memory.{fn_name}", "error": str(exc)})
                    break

        ctx = {
            "understanding": self.understanding,
            "memory_layer": self.memory_layer,
            "knowledge": self.knowledge,
            "compose": self.compose,
            "analysis": analysis,
        }

        for mod_name, _, _, mod in self.modules:
            if hasattr(mod, "observe") and callable(mod.observe):
                try:
                    _call_with_arity(mod.observe, [text, mem, ctx])
                except Exception as exc:
                    turn_errors.append({"phase": "observe", "module": mod_name, "error": str(exc)})

        observe_ms = (time.perf_counter() - t_obs0) * 1000.0
        mem = _to_json_safe(mem)
        analysis = _to_json_safe(analysis)
        memory_after_observe = copy.deepcopy(mem)
        memory_diff = _compute_memory_diff(memory_before, memory_after_observe)

        # Phase 2: respond(text, private_memory)
        t_resp0 = time.perf_counter()
        candidates: list[dict[str, Any]] = []
        for mod_name, abs_file, rel_file, mod in self.modules:
            respond_fn = getattr(mod, "respond", None)
            if not callable(respond_fn):
                continue
            tm0 = time.perf_counter()
            try:
                private_mem = copy.deepcopy(mem)
                raw = _call_with_arity(respond_fn, [text, private_mem, ctx])
                mod_ms = (time.perf_counter() - tm0) * 1000.0
                candidates.extend(
                    _normalize_candidates(raw, mod_name, rel_file, abs_file, respond_fn, mod_ms)
                )
            except Exception as exc:
                turn_errors.append({"phase": "respond", "module": mod_name, "error": str(exc)})
        respond_ms = (time.perf_counter() - t_resp0) * 1000.0

        # Phase 3: arbiter.choose(candidates, text, memory)
        t_arb0 = time.perf_counter()
        winner: dict[str, Any] | None = None
        arbiter_reason = ""
        if self.arbiter is not None and hasattr(self.arbiter, "choose") and callable(self.arbiter.choose):
            try:
                chosen = _call_with_arity(self.arbiter.choose, [copy.deepcopy(candidates), text, copy.deepcopy(mem)])
                if isinstance(chosen, tuple) and len(chosen) == 2 and isinstance(chosen[0], dict) and str(chosen[0].get("reply") or "").strip():
                    winner, arbiter_reason = chosen[0], str(chosen[1])
                elif isinstance(chosen, dict) and str(chosen.get("reply") or "").strip():
                    winner = chosen
                    arbiter_reason = str(chosen.get("arbiter_reason") or "Chosen by custom arbiter.choose()")
                elif isinstance(chosen, str) and chosen.strip():
                    matched = next((c for c in candidates if c["reply"] == chosen.strip()), None)
                    winner = matched or {
                        "module": "arbiter",
                        "rule": "choose",
                        "reply": chosen.strip(),
                        "priority": 50,
                        "confidence": 0.8,
                        "reason": "Direct arbiter reply",
                        "source_file": "",
                        "source_line": 1,
                        "latency_ms": 0.0,
                    }
                    arbiter_reason = "Chosen by custom arbiter.choose()"
            except Exception as exc:
                turn_errors.append({"phase": "arbiter", "module": "arbiter", "error": str(exc)})

        if winner is None:
            winner, arbiter_reason = _default_arbiter_choose(candidates, text, mem)
        arbiter_ms = (time.perf_counter() - t_arb0) * 1000.0

        # Attach source snippet for the winning candidate (strictly confined inside bot_dir).
        winner_snippet = {"start_line": 1, "highlight_line": 1, "code": ""}
        src_rel = str(winner.get("source_file") or "")
        if src_rel and not Path(src_rel).is_absolute():
            candidate_path = self.bot_dir / src_rel
            try:
                src_abs = candidate_path.resolve()
                if (
                    not candidate_path.is_symlink()
                    and os.path.commonpath([str(self.bot_dir), str(src_abs)]) == str(self.bot_dir)
                    and src_abs.is_file()
                ):
                    winner_snippet = _read_snippet(src_abs, int(winner.get("source_line", 1)))
            except (OSError, ValueError):
                pass

        # Mark winning flag on candidate list
        for cand in candidates:
            cand["selected"] = (
                cand.get("module") == winner.get("module")
                and cand.get("rule") == winner.get("rule")
                and cand.get("reply") == winner.get("reply")
            )
        candidates.sort(
            key=lambda c: (1 if c.get("selected") else 0, float(c.get("priority", 0)), float(c.get("confidence", 0))),
            reverse=True,
        )

        # Update conversation history
        history = list(mem.get("history") or [])
        history.append(
            {
                "turn": mem["turn"],
                "user": text,
                "bot": winner["reply"],
                "module": winner.get("module", ""),
            }
        )
        mem["history"] = history[-30:]

        total_ms = (time.perf_counter() - t_start) * 1000.0
        return {
            "reply": winner["reply"],
            "memory": mem,
            "trace": {
                "turn": mem["turn"],
                "layout": self.layout,
                "module_count": len(self.modules),
                "understanding": analysis,
                "memory_before": memory_before,
                "memory_after": memory_after_observe,
                "memory_diff": memory_diff,
                "candidates": candidates,
                "winner": winner,
                "winner_snippet": winner_snippet,
                "arbiter_reason": arbiter_reason,
                "errors": turn_errors,
                "timing": {
                    "observe_ms": round(observe_ms, 3),
                    "respond_ms": round(respond_ms, 3),
                    "arbiter_ms": round(arbiter_ms, 3),
                    "total_ms": round(total_ms, 3),
                },
            },
        }


def inspect_bot(bot_dir: Path) -> dict[str, Any]:
    layout, pkg_root = _detect_layout(bot_dir)
    layers = {}
    for layer in ("understanding", "memory", "knowledge", "compose"):
        d = pkg_root / layer
        f = pkg_root / f"{layer}.py"
        if d.is_dir():
            files = [p.relative_to(bot_dir).as_posix() for p in sorted(d.rglob("*.py")) if "__pycache__" not in p.parts]
            layers[layer] = files
        elif f.is_file():
            layers[layer] = [f.relative_to(bot_dir).as_posix()]
        else:
            layers[layer] = []

    arbiter_files = []
    for cand in (pkg_root / "arbiter.py", pkg_root / "modules" / "arbiter.py"):
        if cand.is_file():
            arbiter_files.append(cand.relative_to(bot_dir).as_posix())

    modules_info: list[dict[str, Any]] = []
    total_rules = 0
    total_lines = 0
    for path in _discover_rule_module_files(pkg_root):
        rel = path.relative_to(bot_dir).as_posix()
        src = path.read_text(encoding="utf-8", errors="replace")
        line_count = len(src.splitlines())
        total_lines += line_count
        has_observe = False
        has_respond = False
        docstring = ""
        rule_count = 0
        try:
            tree = ast.parse(src, filename=rel)
            docstring = (ast.get_docstring(tree) or "").splitlines()[0] if ast.get_docstring(tree) else ""
            for node in tree.body:
                if isinstance(node, ast.FunctionDef):
                    if node.name == "observe":
                        has_observe = True
                    elif node.name == "respond":
                        has_respond = True
            # Count distinct rule IDs from both make_candidate(..., rule, ...) calls and "rule": "..." dicts.
            rule_names: set[str] = set(re.findall(r"""['"]rule['"]\s*:\s*['"]([^'"]+)['"]""", src))
            for call_node in ast.walk(tree):
                if not isinstance(call_node, ast.Call):
                    continue
                fn_name = (
                    call_node.func.id
                    if isinstance(call_node.func, ast.Name)
                    else (call_node.func.attr if isinstance(call_node.func, ast.Attribute) else "")
                )
                if fn_name == "make_candidate":
                    if len(call_node.args) >= 2 and isinstance(call_node.args[1], ast.Constant) and isinstance(call_node.args[1].value, str):
                        rule_names.add(call_node.args[1].value)
                    else:
                        for kw in call_node.keywords:
                            if kw.arg == "rule" and isinstance(kw.value, ast.Constant) and isinstance(kw.value.value, str):
                                rule_names.add(kw.value.value)
            rule_count = max(len(rule_names), 1 if has_respond else 0)
        except SyntaxError:
            rule_count = 0
        total_rules += rule_count
        modules_info.append(
            {
                "name": path.stem,
                "path": rel,
                "has_observe": has_observe,
                "has_respond": has_respond,
                "rule_count": rule_count,
                "line_count": line_count,
                "docstring": docstring,
            }
        )

    test_files = []
    tests_dir = bot_dir / "tests"
    if tests_dir.is_dir():
        test_files = [
            p.relative_to(bot_dir).as_posix()
            for p in sorted(tests_dir.glob("test_*.py"))
        ]

    all_py_lines = 0
    for p in bot_dir.rglob("*.py"):
        if "__pycache__" in p.parts:
            continue
        all_py_lines += len(p.read_text(encoding="utf-8", errors="replace").splitlines())

    return {
        "layout": layout,
        "pkg_root": pkg_root.relative_to(bot_dir).as_posix() if pkg_root != bot_dir else ".",
        "module_count": len(modules_info),
        "rule_count": total_rules,
        "module_lines": total_lines,
        "total_python_lines": all_py_lines,
        "modules": modules_info,
        "layers": layers,
        "arbiter": arbiter_files,
        "test_files": test_files,
    }


def run_unit_tests(bot_dir: Path) -> dict[str, Any]:
    t0 = time.perf_counter()
    _, pkg_root = _detect_layout(bot_dir)
    _prepare_import_paths(bot_dir, pkg_root)
    tests_dir = bot_dir / "tests"
    if not tests_dir.is_dir():
        return {
            "ok": True,
            "total": 0,
            "passed": 0,
            "failed": 0,
            "errors": 0,
            "skipped": 0,
            "duration_ms": 0.0,
            "failures": [],
            "output": "No tests/ directory found.",
        }

    loader = unittest.TestLoader()
    suite = loader.discover(start_dir=str(tests_dir), pattern="test_*.py", top_level_dir=str(tests_dir))
    stream = io.StringIO()
    runner = unittest.TextTestRunner(stream=stream, verbosity=2)
    res = runner.run(suite)
    duration_ms = (time.perf_counter() - t0) * 1000.0
    total = res.testsRun
    failed = len(res.failures)
    errors = len(res.errors)
    skipped = len(res.skipped)
    passed = max(0, total - failed - errors - skipped)

    failure_items = []
    for test, tb in res.failures + res.errors:
        failure_items.append({"test": str(test), "traceback": tb[-1500:]})

    return {
        "ok": res.wasSuccessful() and total > 0,
        "total": total,
        "passed": passed,
        "failed": failed,
        "errors": errors,
        "skipped": skipped,
        "duration_ms": round(duration_ms, 2),
        "failures": failure_items,
        "output": stream.getvalue()[-6000:],
    }


def _check_case_deterministic(reply: str, winner_module: str, case: dict[str, Any]) -> tuple[bool, list[str]]:
    reasons: list[str] = []
    text_low = reply.lower()
    if winner_module in ("fallback", "builtin_fallback") and case.get("allow_fallback") is not True:
        reasons.append("fell_back_to_default")
    min_len = int(case.get("min_len", 4))
    if len(reply.strip()) < min_len:
        reasons.append(f"too_short(<{min_len})")
    must_any = case.get("must_contain_any") or []
    if must_any:
        if not any(str(tok).lower() in text_low for tok in must_any):
            reasons.append(f"missing_any:{must_any[:4]}")
    must_all = case.get("must_contain_all") or []
    for tok in must_all:
        if str(tok).lower() not in text_low:
            reasons.append(f"missing:{tok}")
    must_not = case.get("must_not_contain") or []
    for tok in must_not:
        if str(tok).lower() in text_low:
            reasons.append(f"forbidden:{tok}")
    return len(reasons) == 0, reasons


def run_batch_eval(bot_dir: Path, cases: list[dict[str, Any]]) -> dict[str, Any]:
    t0 = time.perf_counter()
    bot = LoadedBot(bot_dir)
    results: list[dict[str, Any]] = []
    passed_count = 0
    non_fallback_count = 0

    for idx, case in enumerate(cases):
        case_id = str(case.get("id") or f"case_{idx + 1:03d}")
        mem: dict[str, Any] = {}
        setup_turns = case.get("setup_turns") or []
        for s_text in setup_turns:
            step = bot.run_turn(str(s_text), mem)
            mem = step["memory"]
        prompt = str(case.get("prompt") or "")
        out = bot.run_turn(prompt, mem)
        reply = out["reply"]
        winner = out["trace"]["winner"]
        winner_mod = str(winner.get("module") or "")
        det_pass, det_reasons = _check_case_deterministic(reply, winner_mod, case)
        if det_pass:
            passed_count += 1
        if winner_mod not in ("fallback", "builtin_fallback"):
            non_fallback_count += 1
        results.append(
            {
                "id": case_id,
                "category": str(case.get("category") or "general"),
                "setup_turns": setup_turns,
                "prompt": prompt,
                "expected": str(case.get("expected") or ""),
                "reply": reply,
                "winner_module": winner_mod,
                "winner_rule": str(winner.get("rule") or ""),
                "priority": winner.get("priority", 0),
                "latency_ms": out["trace"]["timing"]["total_ms"],
                "deterministic_pass": det_pass,
                "failure_reasons": det_reasons,
                "errors": out["trace"]["errors"],
            }
        )

    total = len(results)
    return {
        "total": total,
        "deterministic_passed": passed_count,
        "deterministic_rate": round(passed_count / total, 4) if total else 0.0,
        "non_fallback_count": non_fallback_count,
        "non_fallback_rate": round(non_fallback_count / total, 4) if total else 0.0,
        "duration_ms": round((time.perf_counter() - t0) * 1000.0, 2),
        "module_count": len(bot.modules),
        "results": results,
    }


def main() -> int:
    proto_out = sys.stdout
    try:
        raw = sys.stdin.read()
        # Redirect stdout to stderr during bot/test execution so print() cannot corrupt JSON IPC.
        sys.stdout = sys.stderr
        req = json.loads(raw) if raw.strip() else {}
        cmd = req.get("cmd")
        bot_dir = Path(req.get("bot_dir", ".")).resolve()

        if cmd == "turn":
            bot = LoadedBot(bot_dir)
            out = bot.run_turn(str(req.get("text") or ""), req.get("memory"))
        elif cmd == "inspect":
            out = inspect_bot(bot_dir)
        elif cmd == "verify_ast":
            out = verify_ast_tree(bot_dir, req.get("extra_files"))
        elif cmd == "run_tests":
            out = run_unit_tests(bot_dir)
        elif cmd == "batch_eval":
            out = run_batch_eval(bot_dir, list(req.get("cases") or []))
        else:
            out = {"error": f"Unknown command: {cmd}"}
            proto_out.write(json.dumps(out, ensure_ascii=False))
            return 2

        proto_out.write(json.dumps(_to_json_safe(out), ensure_ascii=False))
        return 0
    except Exception as exc:
        proto_out.write(
            json.dumps(
                {"error": str(exc), "traceback": traceback.format_exc()[-2000:]},
                ensure_ascii=False,
            )
        )
        return 1
    finally:
        sys.stdout = proto_out


if __name__ == "__main__":
    raise SystemExit(main())
