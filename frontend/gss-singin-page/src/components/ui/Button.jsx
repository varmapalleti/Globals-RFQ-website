export default function Button({ loading = false, children, ...props }) {
  return (
    <button
      {...props}
      disabled={loading || props.disabled}
      className="mt-5 w-full h-12 rounded-lg bg-brand hover:bg-navy text-white font-semibold transition disabled:opacity-70 disabled:cursor-not-allowed flex items-center justify-center gap-2"
    >
      {loading && <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />}
      {children}
    </button>
  );
}
