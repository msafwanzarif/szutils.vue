<template>
  <div class="demo-card">
    <h2>⏱ useTimeTickShared Demo</h2>
    <p class="hint">
      Three timers share one animation-frame loop. The third ticks at most once a second (<code>interval: 1000</code>).
    </p>
    <div v-for="t in timers" :key="t.name" class="row-timer">
      <strong>{{ t.name }}</strong>
      <span>{{ (t.elapsed.value / 1000).toFixed(1) }} s · {{ t.ticks.value }} ticks</span>
      <button @click="t.run" :disabled="t.isRunning.value">Start</button>
      <button @click="t.stop" :disabled="!t.isRunning.value">Stop</button>
    </div>
    <p><strong>Timers running:</strong> {{ running }}</p>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useTimeTickShared } from '.'

const running = ref(0)

function makeTimer(name: string, interval?: number) {
  const elapsed = ref(0)
  const ticks = ref(0)
  const { run, stop, isRunning } = useTimeTickShared({
    interval,
    onTick: (deltaMs, _now, length) => {
      elapsed.value += deltaMs
      ticks.value++
      running.value = length
    },
    onStop: (length) => { running.value = length },
  })
  return { name, elapsed, ticks, run, stop, isRunning }
}

const timers = [
  makeTimer('Timer A'),
  makeTimer('Timer B'),
  makeTimer('Timer C (1s)', 1000),
]
</script>

<style scoped>
.demo-card {
  border: 1px solid #ccc;
  border-radius: 12px;
  padding: 1.5rem;
  max-width: 520px;
  margin: 2rem auto;
  font-family: system-ui, sans-serif;
  background: #f9f9f9;
  box-shadow: 0 4px 10px rgba(0, 0, 0, 0.06);
}
.hint { color: #555; font-size: 0.9rem; }
.row-timer {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  flex-wrap: wrap;
  margin: 0.5rem 0;
}
.row-timer span { flex: 1; font-variant-numeric: tabular-nums; }
button {
  padding: 0.35rem 0.9rem;
  border-radius: 6px;
  border: 1px solid #aaa;
  background: white;
  cursor: pointer;
}
button:disabled { opacity: 0.5; cursor: not-allowed; }
</style>
