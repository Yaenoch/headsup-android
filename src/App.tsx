export default function App() {
  return (
    <main className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-indigo-950 via-slate-900 to-fuchsia-950 p-6 text-center text-white">
      <div className="max-w-md space-y-4 rounded-3xl border border-white/15 bg-white/5 p-8 shadow-2xl backdrop-blur">
        <p className="text-xs font-semibold tracking-[0.25em] text-amber-300 uppercase">
          Heads Up! Party
        </p>
        <h1 className="text-4xl font-black tracking-tight">Scaffold Ready</h1>
        <p className="text-sm text-slate-300">
          T1 frozen types and project configuration are ready. Merge to{' '}
          <code className="rounded bg-white/10 px-1.5 py-0.5 text-amber-200">
            main
          </code>{' '}
          before launching T2, T3, and T4.
        </p>
      </div>
    </main>
  );
}
