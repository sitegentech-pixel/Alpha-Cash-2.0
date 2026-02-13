import Link from 'next/link';

export default function Home() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50 text-gray-900 p-8">
      <h1 className="text-4xl font-extrabold mb-4 bg-clip-text text-transparent bg-gradient-to-r from-indigo-600 to-purple-600">
        Alpha Cash 2.0
      </h1>
      <p className="text-lg text-gray-500 mb-8 max-w-md text-center">
        Seu assistente financeiro inteligente, agora ainda mais poderoso.
      </p>
      <Link
        href="/dashboard"
        className="bg-indigo-600 text-white px-8 py-3 rounded-2xl font-bold shadow-lg shadow-indigo-100 hover:bg-indigo-700 transition-all active:scale-[0.98]"
      >
        Acessar Dashboard
      </Link>
    </div>
  );
}
