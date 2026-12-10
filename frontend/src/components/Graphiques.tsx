// Graphes Chart.js (couleurs légèrement transparentes pour un rendu plus doux).
import { useEffect, useRef } from "react";
import {
  Chart, BarController, BarElement, LineController, LineElement, PointElement,
  CategoryScale, LinearScale, Tooltip, Legend, Filler,
} from "chart.js";

Chart.register(BarController, BarElement, LineController, LineElement, PointElement, CategoryScale, LinearScale, Tooltip, Legend, Filler);

const VERT = "rgba(0, 98, 51, 0.65)";
const OR = "rgba(255, 196, 0, 0.7)";
const ROUGE = "rgba(208, 28, 31, 0.55)";

/** Barres d'XP par jour, objectif quotidien en ligne rouge. */
export function GraphiqueXp({ labels, xp, objectif }: { labels: string[]; xp: number[]; objectif: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!ref.current) return;
    const chart = new Chart(ref.current, {
      data: {
        labels,
        datasets: [
          {
            type: "bar",
            label: "XP gagnés",
            data: xp,
            backgroundColor: xp.map((v) => (v >= objectif ? VERT : OR)),
            borderRadius: 6,
          },
          {
            type: "line",
            label: "Objectif",
            data: labels.map(() => objectif),
            borderColor: ROUGE,
            borderDash: [6, 6],
            borderWidth: 2,
            pointRadius: 0,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { position: "bottom", labels: { boxWidth: 12 } } },
        scales: { y: { beginAtZero: true, grid: { color: "rgba(0,0,0,0.06)" } }, x: { grid: { display: false } } },
      },
    });
    return () => chart.destroy();
  }, [labels, xp, objectif]);
  return <div className="chart-box"><canvas ref={ref} role="img" aria-label="XP gagnés par jour" /></div>;
}

/** Courbe de précision (en %) par jour, zone remplie translucide. */
export function GraphiquePrecision({ labels, precision }: { labels: string[]; precision: (number | null)[] }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!ref.current) return;
    const chart = new Chart(ref.current, {
      type: "line",
      data: {
        labels,
        datasets: [
          {
            label: "Précision (%)",
            data: precision,
            borderColor: VERT,
            backgroundColor: "rgba(0, 98, 51, 0.15)",
            fill: true,
            tension: 0.35,
            spanGaps: true,
            pointBackgroundColor: VERT,
            pointRadius: 4,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          y: { min: 0, max: 100, ticks: { callback: (v) => `${v}%` }, grid: { color: "rgba(0,0,0,0.06)" } },
          x: { grid: { display: false } },
        },
      },
    });
    return () => chart.destroy();
  }, [labels, precision]);
  return <div className="chart-box"><canvas ref={ref} role="img" aria-label="Précision par jour" /></div>;
}
