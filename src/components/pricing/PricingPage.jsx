import React from "react";
import { Check, ArrowLeft, Zap, Shield, Sparkles } from "lucide-react";

export const PricingPage = ({ onBackToLogin }) => {
  const plans = [
    {
      name: "Starter Plan",
      price: "₱1,499",
      period: "per month",
      description: "Perfect for single-branch stores starting their digital journey.",
      features: [
        "Single-branch operation",
        "Next-gen POS cashier engine",
        "1 active staff account",
        "Standard inventory tracking",
        "Local printer printing support",
        "Basic analytics & reports",
        "Offline-resilient sales sync"
      ],
      cta: "Avail Starter Plan",
      popular: false,
      icon: Zap
    },
    {
      name: "Business Plan",
      price: "₱2,999",
      period: "per month",
      description: "Complete solution for computer shops, cybercafes, and scaling retail businesses.",
      features: [
        "Unlimited branches & synchronization",
        "Unlimited staff & advanced RBAC roles",
        "Cybercafe Manager (PC grid terminal)",
        "Prepaid member balance & top-ups",
        "Starting cash drawer shifts & audits",
        "Advanced inventory & stock transfers",
        "Expense loggers & detailed profit analysis",
        "Remote cloud manager dashboard",
        "Priority email/chat support"
      ],
      cta: "Avail Business Plan",
      popular: true,
      icon: Sparkles
    },
    {
      name: "Enterprise Plan",
      price: "Custom",
      period: "tailored pricing",
      description: "Custom software capabilities and dedicated resources for large enterprises.",
      features: [
        "Everything in Business",
        "Multi-preset custom POS profiles",
        "Dedicated cloud database cluster",
        "Custom domain & brand white-labeling",
        "Bi-directional local server sync APIs",
        "24/7 dedicated account manager",
        "Custom customizer layouts & receipts"
      ],
      cta: "Contact Enterprise",
      popular: false,
      icon: Shield
    }
  ];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-100 flex flex-col items-center justify-start py-12 px-4 md:px-8 transition-colors duration-300 relative overflow-hidden">
      {/* Background Blurs */}
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden z-0 pointer-events-none">
        <div className="absolute -top-40 -left-40 w-96 h-96 bg-purple-500/10 rounded-full blur-3xl"></div>
        <div className="absolute -bottom-40 -right-40 w-96 h-96 bg-indigo-500/10 rounded-full blur-3xl"></div>
      </div>

      <div className="max-w-6xl w-full relative z-10">
        {/* Navigation & Header */}
        <div className="flex flex-col md:flex-row justify-between items-center gap-4 mb-12">
          <button
            onClick={onBackToLogin}
            className="flex items-center gap-2 text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 text-sm font-semibold transition-colors cursor-pointer group"
          >
            <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
            Back to Sign In
          </button>
          
          <div className="flex items-center gap-2">
            <img src="/odclogo.jpg" className="w-8 h-8 rounded-lg object-cover" alt="Odyssey Logo" />
            <span className="font-extrabold text-xl tracking-tight bg-gradient-to-r from-purple-600 to-indigo-600 bg-clip-text text-transparent">
              Odyssey-POS
            </span>
          </div>
        </div>

        {/* Hero Section */}
        <div className="text-center mb-16 space-y-4">
          <h2 className="text-4xl md:text-5xl font-black tracking-tight text-slate-900 dark:text-white leading-tight">
            Flexible Plans for <br className="hidden sm:inline" />
            <span className="bg-gradient-to-r from-purple-600 to-indigo-600 bg-clip-text text-transparent">
              Any Size Business
            </span>
          </h2>
          <p className="text-slate-500 dark:text-slate-400 max-w-2xl mx-auto text-base">
            Equip your store, retail branches, or cybercafe gaming stations with real-time analytics, robust inventory controls, and remote cash drawer management.
          </p>
        </div>

        {/* Pricing Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 items-stretch">
          {plans.map((plan, idx) => {
            const PlanIcon = plan.icon;
            return (
              <div
                key={idx}
                className={`bg-white dark:bg-slate-800 rounded-3xl border transition-all duration-300 relative flex flex-col justify-between overflow-hidden ${
                  plan.popular
                    ? "border-purple-500 dark:border-purple-500/80 shadow-2xl scale-105 z-10"
                    : "border-slate-100 dark:border-slate-700/60 shadow-md hover:shadow-xl hover:border-slate-200 dark:hover:border-slate-700"
                }`}
              >
                {/* Popular Badge */}
                {plan.popular && (
                  <div className="absolute top-0 right-0 bg-gradient-to-r from-purple-600 to-indigo-600 text-white text-[10px] uppercase font-black tracking-wider py-1.5 px-4 rounded-bl-2xl">
                    Most Popular
                  </div>
                )}

                <div className="p-8">
                  {/* Icon & Title */}
                  <div className="flex items-center gap-3 mb-6">
                    <div className={`p-2.5 rounded-xl ${
                      plan.popular 
                        ? "bg-purple-100 dark:bg-purple-950/40 text-purple-600" 
                        : "bg-slate-100 dark:bg-slate-900/60 text-slate-500"
                    }`}>
                      <PlanIcon className="w-5 h-5" />
                    </div>
                    <h3 className="font-extrabold text-xl text-slate-900 dark:text-white">
                      {plan.name}
                    </h3>
                  </div>

                  {/* Price */}
                  <div className="flex items-baseline gap-1 mb-4">
                    <span className="text-4xl font-black tracking-tight text-slate-900 dark:text-white">
                      {plan.price}
                    </span>
                    <span className="text-slate-400 text-xs font-semibold">
                      / {plan.period}
                    </span>
                  </div>

                  <p className="text-xs text-slate-400 mb-8 leading-relaxed">
                    {plan.description}
                  </p>

                  <div className="border-t border-slate-100 dark:border-slate-700/50 my-6"></div>

                  {/* Features List */}
                  <ul className="space-y-3.5">
                    {plan.features.map((feature, fIdx) => (
                      <li key={fIdx} className="flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300 font-medium">
                        <Check className="w-4 h-4 text-purple-600 shrink-0 mt-0.5" />
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="p-8 pt-0 mt-auto">
                  <a
                    href="https://odysseyph.com/contact"
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`block w-full text-center rounded-xl py-3 text-xs font-bold transition-all duration-200 cursor-pointer shadow-sm ${
                      plan.popular
                        ? "bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white shadow-purple-500/20"
                        : "bg-slate-100 hover:bg-slate-200 dark:bg-slate-900 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-300"
                    }`}
                  >
                    {plan.cta}
                  </a>
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="text-center mt-16 text-xs text-slate-400">
          © {new Date().getFullYear()} Odyssey-POS. All rights reserved.
        </div>
      </div>
    </div>
  );
};

export default PricingPage;
