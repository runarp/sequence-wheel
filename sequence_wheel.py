#!/usr/bin/env python3
"""Spin a wheel to pick a random sequence of Luke, Axel, and Neo."""

from __future__ import annotations

import math
import random
import tkinter as tk
from tkinter import font as tkfont

NAMES = ("Luke", "Axel", "Neo")
COLORS = ("#2a6f97", "#e07a5f", "#3d405b")
BG = "#1a1a1e"
FG = "#f4f1de"
ACCENT = "#81b29a"
ORDINALS = ("1st", "2nd", "3rd")

# Tk canvas arcs: 0° = east (3 o'clock), positive = counterclockwise.
# Top of wheel (pointer) is 90°.
POINTER_DEG = 90.0


class SequenceWheel:
    def __init__(self, root: tk.Tk) -> None:
        self.root = root
        self.root.title("Sequence Wheel")
        self.root.configure(bg=BG)
        self.root.resizable(False, False)

        self.angle = 0.0
        self.spinning = False
        self.remaining = list(NAMES)
        self.colors = {n: c for n, c in zip(NAMES, COLORS)}
        self.sequence: list[str] = []
        self.pick_index = 0
        self.highlight: str | None = None

        title_font = tkfont.Font(family="Helvetica", size=22, weight="bold")
        body_font = tkfont.Font(family="Helvetica", size=14)
        result_font = tkfont.Font(family="Helvetica", size=16, weight="bold")

        tk.Label(
            root,
            text="Sequence Wheel",
            font=title_font,
            fg=FG,
            bg=BG,
        ).pack(pady=(18, 4))

        self.status = tk.Label(
            root,
            text="Spin to pick 1st in the sequence",
            font=body_font,
            fg=ACCENT,
            bg=BG,
        )
        self.status.pack(pady=(0, 8))

        self.canvas = tk.Canvas(
            root,
            width=420,
            height=420,
            bg=BG,
            highlightthickness=0,
        )
        self.canvas.pack(padx=24)

        self.result = tk.Label(
            root,
            text="Order: —",
            font=result_font,
            fg=FG,
            bg=BG,
        )
        self.result.pack(pady=(12, 8))

        btn_frame = tk.Frame(root, bg=BG)
        btn_frame.pack(pady=(4, 20))

        self.spin_btn = tk.Button(
            btn_frame,
            text="Spin",
            font=body_font,
            command=self.start_spin,
            bg=ACCENT,
            fg="#1a1a1e",
            activebackground="#6a9a82",
            activeforeground="#1a1a1e",
            relief="flat",
            padx=22,
            pady=8,
            cursor="hand2",
        )
        self.spin_btn.pack(side="left", padx=6)

        self.reset_btn = tk.Button(
            btn_frame,
            text="Reset",
            font=body_font,
            command=self.reset,
            bg="#3d405b",
            fg=FG,
            activebackground="#2f3145",
            activeforeground=FG,
            relief="flat",
            padx=22,
            pady=8,
            cursor="hand2",
        )
        self.reset_btn.pack(side="left", padx=6)

        self.draw_wheel()

    def slice_deg(self) -> float:
        return 360.0 / len(self.remaining)

    def name_at_pointer(self) -> str:
        """Return whoever is under the top pointer right now."""
        n = len(self.remaining)
        slice_deg = 360.0 / n
        # Offset from wheel rotation to the fixed pointer, in slice space.
        rel = (POINTER_DEG - self.angle) % 360.0
        # Keep exact boundaries from flipping to the neighbor.
        if rel >= 360.0 - 1e-9:
            rel = 0.0
        idx = min(int(rel / slice_deg), n - 1)
        return self.remaining[idx]

    def draw_wheel(self) -> None:
        self.canvas.delete("all")
        cx, cy, r = 210, 210, 160
        names = self.remaining if self.remaining else list(NAMES)
        n = len(names)
        slice_deg = 360.0 / n

        for i, name in enumerate(names):
            start = self.angle + i * slice_deg
            color = self.colors[name]
            self.canvas.create_arc(
                cx - r,
                cy - r,
                cx + r,
                cy + r,
                start=start,
                extent=slice_deg,
                fill=color,
                outline="#f4f1de" if name == self.highlight else "#0f0f12",
                width=4 if name == self.highlight else 2,
                style="pieslice",
            )
            mid = math.radians(start + slice_deg / 2.0)
            tx = cx + (r * 0.58) * math.cos(mid)
            ty = cy - (r * 0.58) * math.sin(mid)
            self.canvas.create_text(
                tx,
                ty,
                text=name,
                fill="white",
                font=("Helvetica", 16, "bold"),
                angle=(start + slice_deg / 2.0 - 90.0) % 360.0,
            )

        self.canvas.create_oval(
            cx - r,
            cy - r,
            cx + r,
            cy + r,
            outline="#f4f1de",
            width=3,
        )
        self.canvas.create_oval(
            cx - 22,
            cy - 22,
            cx + 22,
            cy + 22,
            fill="#f4f1de",
            outline="#1a1a1e",
            width=2,
        )
        # Pointer at top, tip on the rim
        self.canvas.create_polygon(
            cx - 14,
            28,
            cx + 14,
            28,
            cx,
            58,
            fill="#e9c46a",
            outline="#1a1a1e",
            width=2,
        )

    def start_spin(self) -> None:
        if self.spinning or not self.remaining:
            return

        self.spinning = True
        self.highlight = None
        self.spin_btn.configure(state="disabled")
        ordinal = ORDINALS[self.pick_index]
        self.status.configure(text=f"Spinning for {ordinal}…")

        # Land on a random angle; the winner is whoever ends under the pointer.
        # That way the visual and the pick can never disagree.
        extra_turns = random.uniform(5.0, 8.0) * 360.0
        # Bias away from exact slice edges so the pointer isn't on a border.
        n = len(self.remaining)
        slice_deg = 360.0 / n
        winner_idx = random.randrange(n)
        # Center of winner slice at POINTER_DEG ⇒ angle such that:
        # angle + winner_idx * slice + slice/2 ≡ POINTER (mod 360)
        target = (
            POINTER_DEG - winner_idx * slice_deg - slice_deg / 2.0
        ) % 360.0
        # Small jitter, but stay well inside the slice (±20% of half-slice)
        jitter = random.uniform(-slice_deg * 0.2, slice_deg * 0.2)
        final = (target + jitter) % 360.0

        self.spin_start = self.angle
        delta = (final - self.angle) % 360.0
        self.spin_end = self.angle + extra_turns + delta
        self.spin_t = 0.0
        self.spin_duration = 3.2
        self.animate()

    def animate(self) -> None:
        self.spin_t += 0.016
        t = min(1.0, self.spin_t / self.spin_duration)
        eased = 1.0 - (1.0 - t) ** 3
        self.angle = (
            self.spin_start + (self.spin_end - self.spin_start) * eased
        ) % 360.0
        self.draw_wheel()

        if t < 1.0:
            self.root.after(16, self.animate)
        else:
            self.angle = self.spin_end % 360.0
            self.draw_wheel()
            self.finish_pick()

    def finish_pick(self) -> None:
        # Single source of truth: whatever the pointer is on.
        winner = self.name_at_pointer()
        self.highlight = winner
        self.draw_wheel()

        ordinal = ORDINALS[self.pick_index]
        self.status.configure(text=f"{ordinal}: {winner}!")
        self.sequence.append(winner)

        order_text = " → ".join(
            f"{i}. {name}" for i, name in enumerate(self.sequence, start=1)
        )
        self.result.configure(text=f"Order: {order_text}")

        # Hold the winning view so the stop position is obvious, then continue.
        self.root.after(900, lambda: self._after_reveal(winner))

    def _after_reveal(self, winner: str) -> None:
        self.remaining = [n for n in self.remaining if n != winner]
        self.pick_index += 1
        self.highlight = None
        self.spinning = False

        if self.remaining:
            # Keep current rotation; remap so the wheel doesn't jump oddly.
            self.angle = 0.0
            ordinal = ORDINALS[self.pick_index]
            self.status.configure(text=f"Spin to pick {ordinal} in the sequence")
            self.spin_btn.configure(state="normal")
            self.draw_wheel()
        else:
            self.status.configure(text="Sequence complete!")
            self.spin_btn.configure(state="disabled")
            self.remaining = []
            self.angle = 0.0
            self.draw_wheel()
            self.canvas.create_text(
                210,
                210,
                text="Done",
                fill="#1a1a1e",
                font=("Helvetica", 14, "bold"),
            )

    def reset(self) -> None:
        self.spinning = False
        self.remaining = list(NAMES)
        self.sequence = []
        self.pick_index = 0
        self.angle = 0.0
        self.highlight = None
        self.status.configure(text="Spin to pick 1st in the sequence")
        self.result.configure(text="Order: —")
        self.spin_btn.configure(state="normal")
        self.draw_wheel()


def main() -> None:
    root = tk.Tk()
    SequenceWheel(root)
    root.mainloop()


if __name__ == "__main__":
    main()
