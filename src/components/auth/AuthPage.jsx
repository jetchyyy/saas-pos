import React, { useState } from "react";
import { useAuth } from "../../contexts/AuthContext";
import { Store, User, Lock, Mail } from "lucide-react";
import PricingPage from "../pricing/PricingPage";

export const AuthPage = () => {
  const { login } = useAuth();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPricing, setShowPricing] = useState(false);

  // Login Form States
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await login(loginEmail, loginPassword);
    } catch (err) {
      setError(err.message || "Failed to sign in. Check credentials.");
    } finally {
      setLoading(false);
    }
  };

  if (showPricing) {
    return <PricingPage onBackToLogin={() => setShowPricing(false)} />;
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-100 flex items-center justify-center p-4 transition-colors duration-300">
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden z-0 pointer-events-none">
        <div className="absolute -top-40 -left-40 w-96 h-96 bg-purple-500/10 rounded-full blur-3xl"></div>
        <div className="absolute -bottom-40 -right-40 w-96 h-96 bg-indigo-500/10 rounded-full blur-3xl"></div>
      </div>

      <div className="w-full max-w-2xl bg-white dark:bg-slate-800 rounded-3xl shadow-2xl border border-slate-100 dark:border-slate-700/60 overflow-hidden relative z-10 flex flex-col md:flex-row min-h-[500px]">
        {/* Left decoration panel */}
        <div className="md:w-5/12 bg-gradient-to-tr from-purple-600 to-indigo-600 p-8 text-white flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 mb-8">
              <img src="/odclogo.jpg" className="w-8 h-8 rounded-lg object-cover" alt="Odyssey Logo" />
              <span className="font-extrabold text-xl tracking-tight">Odyssey-POS</span>
            </div>
            <h2 className="text-2xl font-bold leading-tight mb-2">
              Next-Gen Multi-Tenant POS
            </h2>
            <p className="text-sm text-purple-100">
              Enterprise management terminal. Contact system administrators to register a business or obtain credentials.
            </p>
          </div>
          <div className="text-xs text-purple-200 mt-8 md:mt-0">
            Powered by OdysseyPH IT Solutions
          </div>
        </div>

        {/* Right input panel */}
        <div className="md:w-7/12 p-8 flex flex-col justify-center">
          {error && (
            <div className="bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 p-3 rounded-xl text-xs mb-4 border border-red-100 dark:border-red-900/30">
              {error}
            </div>
          )}

          <form onSubmit={handleLoginSubmit} className="space-y-4">
            <div>
              <h3 className="text-xl font-bold mb-1">Welcome Back</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-6">
                Sign in to manage your branch or company
              </p>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold mb-1 text-slate-500">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="absolute left-3 top-3 w-4 h-4 text-slate-400" />
                  <input
                    type="email"
                    required
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl py-2.5 pl-10 pr-4 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
                    placeholder="you@email.com"
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1 text-slate-500">
                  Password
                </label>
                <div className="relative">
                  <Lock className="absolute left-3 top-3 w-4 h-4 text-slate-400" />
                  <input
                    type="password"
                    required
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl py-2.5 pl-10 pr-4 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
                    placeholder="••••••••"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white rounded-xl py-2.5 font-bold text-sm shadow-md transition-all duration-200 cursor-pointer disabled:opacity-50"
            >
              {loading ? "Signing in..." : "Sign In"}
            </button>

            <div className="text-center mt-6 pt-4 border-t border-slate-100 dark:border-slate-700/60">
              <button
                type="button"
                onClick={() => setShowPricing(true)}
                className="text-xs font-bold text-purple-600 hover:text-purple-700 dark:text-purple-400 dark:hover:text-purple-300 transition-colors cursor-pointer"
              >
                View Pricing Plans & Feature Tiers
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
