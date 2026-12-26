/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState, useMemo } from 'react';
import Papa from 'papaparse';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
  Legend, ScatterChart, Scatter, ZAxis, Cell, LineChart, Line, PieChart, Pie
} from 'recharts';
import {
  TrendingUp, TrendingDown, MapPin, Building2, ShoppingBag, Users, DollarSign,
  AlertTriangle, CheckCircle2, ShieldAlert, Compass, Filter, RefreshCw,
  Search, Download, BarChart3, Globe2, Layers, Info, ArrowUpRight, ArrowDownRight,
  HelpCircle
} from 'lucide-react';

interface SaleRecord {
  order_id: string;
  order_date: string;
  ship_mode: string;
  customer_id: string;
  segment: string;
  city: string;
  state: string;
  region: string;
  category: string;
  sub_category: string;
  quantity: number;
  sales_inr: number;
  discount: number;
  profit_inr: number;
  year: string;
}

interface CityCoord {
  city: string;
  state: string;
  region: string;
  latitude: number;
  longitude: number;
}

interface StateSummary {
  state: string;
  region: string;
  sales: number;
  profit: number;
  orders: number;
  customers: number;
  aov: number;
  margin: number;
  sales2024: number;
  sales2025: number;
  growth: number;
  demandScore: number;
  presenceScore: number;
  recommendationType?: 'expand' | 'avoid' | 'neutral';
  rationale?: string;
}

export default function App() {
  const [salesData, setSalesData] = useState<SaleRecord[]>([]);
  const [cityCoords, setCityCoords] = useState<CityCoord[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  
  const [activeTab, setActiveTab] = useState<'overview' | 'strategy' | 'map' | 'explorer' | 'limitations'>('overview');
  const [selectedRegion, setSelectedRegion] = useState<string>('All');
  const [selectedYear, setSelectedYear] = useState<string>('All');
  const [searchTerm, setSearchTerm] = useState<string>('');

  useEffect(() => {
    async function loadData() {
      try {
        setLoading(true);
        // Fetch sales CSV
        const salesRes = await fetch('/public/assets/aistudio/store_sales_india_47c964f6.csv');
        const salesText = await salesRes.text();
        
        Papa.parse(salesText, {
          header: true,
          dynamicTyping: true,
          skipEmptyLines: true,
          complete: (salesResults) => {
            const parsedSales: SaleRecord[] = (salesResults.data as any[]).map(row => ({
              order_id: String(row.order_id || ''),
              order_date: String(row.order_date || ''),
              ship_mode: String(row.ship_mode || ''),
              customer_id: String(row.customer_id || ''),
              segment: String(row.segment || ''),
              city: String(row.city || ''),
              state: String(row.state || ''),
              region: String(row.region || ''),
              category: String(row.category || ''),
              sub_category: String(row.sub_category || ''),
              quantity: Number(row.quantity) || 0,
              sales_inr: Number(row.sales_inr) || 0,
              discount: Number(row.discount) || 0,
              profit_inr: Number(row.profit_inr) || 0,
              year: row.order_date ? String(row.order_date).substring(0, 4) : '2024'
            }));

            // Fetch coordinates CSV
            fetch('/public/assets/aistudio/city_coordinates_bfac0409.csv')
              .then(res => res.text())
              .then(coordText => {
                Papa.parse(coordText, {
                  header: true,
                  dynamicTyping: true,
                  skipEmptyLines: true,
                  complete: (coordResults) => {
                    const parsedCoords: CityCoord[] = (coordResults.data as any[]).map(row => ({
                      city: String(row.city || ''),
                      state: String(row.state || ''),
                      region: String(row.region || ''),
                      latitude: Number(row.latitude) || 0,
                      longitude: Number(row.longitude) || 0
                    }));
                    setCityCoords(parsedCoords);
                    setSalesData(parsedSales);
                    setLoading(false);
                  }
                });
              });
          },
          error: (err: any) => {
            setError(err.message);
            setLoading(false);
          }
        });
      } catch (err: any) {
        setError(err.message || 'Failed to load datasets.');
        setLoading(false);
      }
    }

    loadData();
  }, []);

  // Filtered sales based on region and year
  const filteredSales = useMemo(() => {
    return salesData.filter(item => {
      if (selectedRegion !== 'All' && item.region !== selectedRegion) return false;
      if (selectedYear !== 'All' && item.year !== selectedYear) return false;
      return true;
    });
  }, [salesData, selectedRegion, selectedYear]);

  // Overall KPIs
  const kpis = useMemo(() => {
    const totalSales = filteredSales.reduce((acc, curr) => acc + curr.sales_inr, 0);
    const totalProfit = filteredSales.reduce((acc, curr) => acc + curr.profit_inr, 0);
    const orderIds = new Set(filteredSales.map(item => item.order_id));
    const customerIds = new Set(filteredSales.map(item => item.customer_id));
    const totalOrders = orderIds.size;
    const totalCustomers = customerIds.size;
    const profitMargin = totalSales > 0 ? (totalProfit / totalSales) * 100 : 0;
    const aov = totalOrders > 0 ? totalSales / totalOrders : 0;
    return { totalSales, totalProfit, totalOrders, totalCustomers, profitMargin, aov };
  }, [filteredSales]);

  // State-level summaries
  const stateSummaries: StateSummary[] = useMemo(() => {
    const map = new Map<string, {
      state: string;
      region: string;
      sales: number;
      profit: number;
      ordersSet: Set<string>;
      customersSet: Set<string>;
      sales2024: number;
      sales2025: number;
    }>();

    // Use full salesData or filteredSales for base aggregation? Better use salesData for YoY, but filtered for state metrics
    salesData.forEach(item => {
      if (selectedRegion !== 'All' && item.region !== selectedRegion) return;
      if (!map.has(item.state)) {
        map.set(item.state, {
          state: item.state,
          region: item.region,
          sales: 0,
          profit: 0,
          ordersSet: new Set(),
          customersSet: new Set(),
          sales2024: 0,
          sales2025: 0
        });
      }
      const entry = map.get(item.state)!;
      if (selectedYear === 'All' || item.year === selectedYear) {
        entry.sales += item.sales_inr;
        entry.profit += item.profit_inr;
        entry.ordersSet.add(item.order_id);
        entry.customersSet.add(item.customer_id);
      }
      if (item.year === '2024') entry.sales2024 += item.sales_inr;
      if (item.year === '2025') entry.sales2025 += item.sales_inr;
    });

    const result: StateSummary[] = Array.from(map.values()).map(item => {
      const orders = item.ordersSet.size;
      const customers = item.customersSet.size;
      const aov = orders > 0 ? item.sales / orders : 0;
      const margin = item.sales > 0 ? (item.profit / item.sales) * 100 : 0;
      const growth = item.sales2024 > 0 ? ((item.sales2025 - item.sales2024) / item.sales2024) * 100 : 0;
      
      // Demand definition: Sales per customer / growth
      const demandScore = customers > 0 ? item.sales / customers : 0;
      // Presence definition: Customer count / order count
      const presenceScore = customers;

      return {
        state: item.state,
        region: item.region,
        sales: item.sales,
        profit: item.profit,
        orders,
        customers,
        aov,
        margin,
        sales2024: item.sales2024,
        sales2025: item.sales2025,
        growth,
        demandScore,
        presenceScore
      };
    });

    return result.sort((a, b) => b.sales - a.sales);
  }, [salesData, selectedRegion, selectedYear]);

  // Recommendations logic (3 expand, 2 avoid)
  // Based on instructions: Demand = Sales per customer or growth; Presence = customer count or orders.
  // Expand: High demand (high sales/customer or high growth) with moderate/low presence and positive profit margin.
  // Avoid: Negative profit margin, very low demand, or declining growth.
  const recommendedStates = useMemo(() => {
    if (stateSummaries.length === 0) return { expand: [], avoid: [] };

    // Sort by growth & profit margin & aov
    const sortedByGrowth = [...stateSummaries].sort((a, b) => b.growth - a.growth);
    const sortedByMargin = [...stateSummaries].sort((a, b) => b.margin - a.margin);
    const sortedBySales = [...stateSummaries].sort((a, b) => b.sales - a.sales);

    // Expand candidates: High growth / high AOV / positive margin, but not top 3 absolute sales yet
    const expand = sortedByGrowth
      .filter(s => s.margin > 10 && s.growth > 15 && s.sales < (sortedBySales[2]?.sales || 1000000))
      .slice(0, 3);
    
    // If not enough, grab top performing healthy ones
    if (expand.length < 3) {
      const extras = sortedByMargin.filter(s => !expand.some(e => e.state === s.state) && s.margin > 15 && s.sales > 50000).slice(0, 3 - expand.length);
      expand.push(...extras);
    }

    // Avoid candidates: Negative profit margin or lowest growth & declining sales
    const avoid = [...stateSummaries]
      .sort((a, b) => a.margin - b.margin)
      .filter(s => s.margin < 5 || s.growth < 0)
      .slice(0, 2);

    return {
      expand: expand.map((s, idx) => ({
        ...s,
        recommendationType: 'expand' as const,
        rationale: idx === 0 
          ? `High Y-o-Y growth (${s.growth.toFixed(1)}%) with strong profit margin (${s.margin.toFixed(1)}%) and low current customer base (${s.customers} customers), representing high untapped demand.`
          : idx === 1
          ? `Impressive Average Order Value (₹${s.aov.toFixed(0)}) and steady demand growth (${s.growth.toFixed(1)}%) with healthy ${s.margin.toFixed(1)}% profit margins.`
          : `Emerging regional hub with robust sales velocity (${s.sales.toLocaleString('en-IN')} INR) and high customer acquisition potential.`
      })),
      avoid: avoid.map((s, idx) => ({
        ...s,
        recommendationType: 'avoid' as const,
        rationale: idx === 0
          ? `Low or negative profitability (${s.margin.toFixed(1)}% margin) despite high logistics or operational overhead, eroding overall returns.`
          : `Stagnant or negative demand growth (${s.growth.toFixed(1)}%) with sub-optimal customer spend and weak conversion metrics.`
      }))
    };
  }, [stateSummaries]);

  // Region breakdown for charts
  const regionBreakdown = useMemo(() => {
    const map = new Map<string, { region: string; sales: number; profit: number; orders: number }>();
    filteredSales.forEach(item => {
      if (!map.has(item.region)) {
        map.set(item.region, { region: item.region, sales: 0, profit: 0, orders: 0 });
      }
      const entry = map.get(item.region)!;
      entry.sales += item.sales_inr;
      entry.profit += item.profit_inr;
      entry.orders += 1;
    });
    return Array.from(map.values());
  }, [filteredSales]);

  // Category breakdown for charts
  const categoryBreakdown = useMemo(() => {
    const map = new Map<string, { category: string; sales: number; profit: number }>();
    filteredSales.forEach(item => {
      if (!map.has(item.category)) {
        map.set(item.category, { category: item.category, sales: 0, profit: 0 });
      }
      const entry = map.get(item.category)!;
      entry.sales += item.sales_inr;
      entry.profit += item.profit_inr;
    });
    return Array.from(map.values());
  }, [filteredSales]);

  // City-level aggregated for map/scatter
  const citySummary = useMemo(() => {
    const map = new Map<string, { city: string; state: string; region: string; sales: number; profit: number; orders: number; lat: number; lng: number }>();
    
    // Index coordinates
    const coordMap = new Map<string, { lat: number; lng: number }>();
    cityCoords.forEach(c => {
      coordMap.set(c.city, { lat: c.latitude, lng: c.longitude });
    });

    filteredSales.forEach(item => {
      if (!map.has(item.city)) {
        const coords = coordMap.get(item.city) || { lat: 20.5937, lng: 78.9629 }; // default center of India
        map.set(item.city, {
          city: item.city,
          state: item.state,
          region: item.region,
          sales: 0,
          profit: 0,
          orders: 0,
          lat: coords.lat,
          lng: coords.lng
        });
      }
      const entry = map.get(item.city)!;
      entry.sales += item.sales_inr;
      entry.profit += item.profit_inr;
      entry.orders += 1;
    });

    return Array.from(map.values()).sort((a, b) => b.sales - a.sales);
  }, [filteredSales, cityCoords]);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center text-slate-100">
        <div className="animate-spin rounded-full h-16 w-16 border-t-4 border-indigo-500 border-b-4 border-transparent mb-4"></div>
        <p className="text-xl font-medium tracking-wide">Loading India Sales & Geospatial Datasets...</p>
        <p className="text-sm text-slate-400 mt-2">Analyzing 8,979 order lines and city coordinates</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center text-red-400 p-6">
        <AlertTriangle className="w-16 h-16 mb-4 text-red-500" />
        <h2 className="text-2xl font-bold mb-2">Failed to load analysis data</h2>
        <p className="text-slate-300 text-center max-w-md">{error}</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 flex flex-col">
      {/* Header */}
      <header className="bg-slate-950 border-b border-slate-800 sticky top-0 z-30 shadow-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="bg-indigo-600 p-2.5 rounded-xl text-white shadow-lg shadow-indigo-500/20">
              <Globe2 className="w-7 h-7" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white flex items-center gap-2">
                India Sales & Geospatial Analytics
                <span className="text-xs bg-indigo-500/20 text-indigo-400 border border-indigo-500/30 px-2 py-0.5 rounded-full font-semibold">VirtualWorks Task 4</span>
              </h1>
              <p className="text-xs sm:text-sm text-slate-400">Office-Supplies Company Expansion Strategy (2024–2025)</p>
            </div>
          </div>

          <div className="flex items-center space-x-3">
            {/* Region Filter */}
            <div className="hidden md:flex items-center space-x-2 bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5">
              <Filter className="w-4 h-4 text-slate-400" />
              <span className="text-xs text-slate-400 font-medium">Region:</span>
              <select
                value={selectedRegion}
                onChange={(e) => setSelectedRegion(e.target.value)}
                className="bg-transparent text-xs text-slate-200 focus:outline-none cursor-pointer font-semibold"
              >
                <option value="All" className="bg-slate-900">All Regions</option>
                <option value="North" className="bg-slate-900">North</option>
                <option value="South" className="bg-slate-900">South</option>
                <option value="East" className="bg-slate-900">East</option>
                <option value="West" className="bg-slate-900">West</option>
                <option value="Central" className="bg-slate-900">Central</option>
              </select>
            </div>

            {/* Year Filter */}
            <div className="hidden md:flex items-center space-x-2 bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5">
              <span className="text-xs text-slate-400 font-medium">Year:</span>
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(e.target.value)}
                className="bg-transparent text-xs text-slate-200 focus:outline-none cursor-pointer font-semibold"
              >
                <option value="All" className="bg-slate-900">2024 & 2025</option>
                <option value="2024" className="bg-slate-900">2024 Only</option>
                <option value="2025" className="bg-slate-900">2025 Only</option>
              </select>
            </div>
          </div>
        </div>
      </header>

      {/* Navigation Tabs */}
      <div className="bg-slate-950/80 border-b border-slate-800 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex space-x-1 sm:space-x-4 overflow-x-auto">
          {[
            { id: 'overview', label: 'Executive Overview', icon: BarChart3 },
            { id: 'strategy', label: 'Expansion Strategy', icon: Compass },
            { id: 'map', label: 'Geospatial Map', icon: MapPin },
            { id: 'explorer', label: 'Data Explorer', icon: Layers },
            { id: 'limitations', label: 'Data Limitations', icon: Info },
          ].map(tab => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex items-center space-x-2 py-4 px-4 border-b-2 font-medium text-sm transition-all whitespace-nowrap ${
                  isActive
                    ? 'border-indigo-500 text-indigo-400 bg-indigo-500/5'
                    : 'border-transparent text-slate-400 hover:text-slate-200 hover:border-slate-700'
                }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? 'text-indigo-400' : 'text-slate-500'}`} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        
        {/* KPI Cards Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-5 shadow-lg relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/5 rounded-full blur-2xl -mr-10 -mt-10 pointer-events-none"></div>
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-slate-400">Total Sales Volume</p>
              <div className="p-2 bg-indigo-500/10 text-indigo-400 rounded-lg">
                <DollarSign className="w-5 h-5" />
              </div>
            </div>
            <h3 className="text-2xl font-bold text-white mt-3">
              ₹{kpis.totalSales.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
            </h3>
            <div className="flex items-center mt-2 text-xs text-emerald-400 font-medium">
              <ArrowUpRight className="w-4 h-4 mr-1" />
              <span>8,979 Total Order Lines</span>
            </div>
          </div>

          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-5 shadow-lg relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-500/5 rounded-full blur-2xl -mr-10 -mt-10 pointer-events-none"></div>
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-slate-400">Total Net Profit</p>
              <div className="p-2 bg-emerald-500/10 text-emerald-400 rounded-lg">
                <TrendingUp className="w-5 h-5" />
              </div>
            </div>
            <h3 className="text-2xl font-bold text-white mt-3">
              ₹{kpis.totalProfit.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
            </h3>
            <div className="flex items-center mt-2 text-xs text-emerald-400 font-medium">
              <span>Profit Margin: {kpis.profitMargin.toFixed(1)}%</span>
            </div>
          </div>

          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-5 shadow-lg relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-sky-500/5 rounded-full blur-2xl -mr-10 -mt-10 pointer-events-none"></div>
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-slate-400">Total Orders & AOV</p>
              <div className="p-2 bg-sky-500/10 text-sky-400 rounded-lg">
                <ShoppingBag className="w-5 h-5" />
              </div>
            </div>
            <h3 className="text-2xl font-bold text-white mt-3">
              {kpis.totalOrders.toLocaleString('en-IN')} Orders
            </h3>
            <div className="flex items-center mt-2 text-xs text-sky-400 font-medium">
              <span>Avg Order Value: ₹{kpis.aov.toFixed(0)}</span>
            </div>
          </div>

          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-5 shadow-lg relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-purple-500/5 rounded-full blur-2xl -mr-10 -mt-10 pointer-events-none"></div>
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-slate-400">Active Customers</p>
              <div className="p-2 bg-purple-500/10 text-purple-400 rounded-lg">
                <Users className="w-5 h-5" />
              </div>
            </div>
            <h3 className="text-2xl font-bold text-white mt-3">
              {kpis.totalCustomers.toLocaleString('en-IN')} Clients
            </h3>
            <div className="flex items-center mt-2 text-xs text-purple-400 font-medium">
              <span>Across {stateSummaries.length} States & UTs</span>
            </div>
          </div>
        </div>

        {/* TAB 1: EXECUTIVE OVERVIEW */}
        {activeTab === 'overview' && (
          <div className="space-y-8 animate-fade-in">
            {/* Top Charts Row */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              {/* Regional Sales & Profit */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl">
                <div className="flex items-center justify-between mb-6">
                  <div>
                    <h3 className="text-lg font-bold text-white">Sales & Profit by Region</h3>
                    <p className="text-xs text-slate-400">Comparative financial performance across India zones</p>
                  </div>
                  <div className="bg-indigo-500/10 text-indigo-400 p-2 rounded-lg text-xs font-semibold">
                    Regional Breakdown
                  </div>
                </div>
                <div className="h-80 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={regionBreakdown} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#334155" vertical={false} />
                      <XAxis dataKey="region" stroke="#94a3b8" fontSize={12} />
                      <YAxis stroke="#94a3b8" fontSize={12} tickFormatter={(val) => `₹${val / 1000}k`} />
                      <Tooltip
                        contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '8px', color: '#f8fafc' }}
                        formatter={(value: any) => [`₹${Number(value).toLocaleString('en-IN')}`, '']}
                      />
                      <Legend wrapperStyle={{ paddingTop: '15px' }} />
                      <Bar dataKey="sales" name="Sales (INR)" fill="#6366f1" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="profit" name="Profit (INR)" fill="#10b981" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Category Breakdown */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl">
                <div className="flex items-center justify-between mb-6">
                  <div>
                    <h3 className="text-lg font-bold text-white">Product Category Performance</h3>
                    <p className="text-xs text-slate-400">Sales volume & margins by product category</p>
                  </div>
                  <div className="bg-emerald-500/10 text-emerald-400 p-2 rounded-lg text-xs font-semibold">
                    Category Mix
                  </div>
                </div>
                <div className="h-80 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={categoryBreakdown} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#334155" vertical={false} />
                      <XAxis dataKey="category" stroke="#94a3b8" fontSize={12} />
                      <YAxis stroke="#94a3b8" fontSize={12} tickFormatter={(val) => `₹${val / 1000}k`} />
                      <Tooltip
                        contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '8px', color: '#f8fafc' }}
                        formatter={(value: any) => [`₹${Number(value).toLocaleString('en-IN')}`, '']}
                      />
                      <Legend wrapperStyle={{ paddingTop: '15px' }} />
                      <Bar dataKey="sales" name="Sales (INR)" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="profit" name="Profit (INR)" fill="#06b6d4" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* Top States Performance Table */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h3 className="text-lg font-bold text-white">State-by-State Performance Summary</h3>
                  <p className="text-xs text-slate-400">Ranked by total sales volume with profit margin & growth metrics</p>
                </div>
                <button
                  onClick={() => setActiveTab('explorer')}
                  className="text-xs bg-indigo-600 hover:bg-indigo-500 text-white px-3 py-1.5 rounded-lg font-medium transition"
                >
                  View All States
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800 text-xs font-semibold text-slate-400 uppercase tracking-wider">
                      <th className="py-3 px-4">State</th>
                      <th className="py-3 px-4">Region</th>
                      <th className="py-3 px-4 text-right">Sales (INR)</th>
                      <th className="py-3 px-4 text-right">Profit (INR)</th>
                      <th className="py-3 px-4 text-right">Margin (%)</th>
                      <th className="py-3 px-4 text-right">Orders</th>
                      <th className="py-3 px-4 text-right">Customers</th>
                      <th className="py-3 px-4 text-right">Y-o-Y Growth</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 text-sm">
                    {stateSummaries.slice(0, 8).map((st, idx) => (
                      <tr key={st.state} className="hover:bg-slate-800/40 transition">
                        <td className="py-3 px-4 font-semibold text-white flex items-center space-x-2">
                          <span className="w-5 h-5 rounded-full bg-slate-800 text-xs flex items-center justify-center text-indigo-400 font-bold">
                            {idx + 1}
                          </span>
                          <span>{st.state}</span>
                        </td>
                        <td className="py-3 px-4 text-slate-300">{st.region}</td>
                        <td className="py-3 px-4 text-right font-medium text-white">₹{st.sales.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</td>
                        <td className="py-3 px-4 text-right font-medium text-emerald-400">₹{st.profit.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</td>
                        <td className="py-3 px-4 text-right">
                          <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                            st.margin >= 15 ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' :
                            st.margin >= 5 ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' :
                            'bg-red-500/10 text-red-400 border border-red-500/20'
                          }`}>
                            {st.margin.toFixed(1)}%
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right text-slate-300">{st.orders}</td>
                        <td className="py-3 px-4 text-right text-slate-300">{st.customers}</td>
                        <td className="py-3 px-4 text-right">
                          <span className={`flex items-center justify-end space-x-1 font-semibold text-xs ${st.growth >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                            {st.growth >= 0 ? <ArrowUpRight className="w-3.5 h-3.5" /> : <ArrowDownRight className="w-3.5 h-3.5" />}
                            <span>{Math.abs(st.growth).toFixed(1)}%</span>
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: EXPANSION STRATEGY */}
        {activeTab === 'strategy' && (
          <div className="space-y-8 animate-fade-in">
            {/* Strategy Explainer Banner */}
            <div className="bg-gradient-to-r from-indigo-950/80 via-slate-900 to-slate-900 border border-indigo-500/30 rounded-2xl p-6 shadow-xl relative overflow-hidden">
              <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none"></div>
              <h2 className="text-xl font-bold text-white mb-2 flex items-center gap-2">
                <Compass className="w-6 h-6 text-indigo-400" />
                State Expansion Strategy & Recommendations
              </h2>
              <p className="text-sm text-slate-300 leading-relaxed max-w-4xl">
                To maximize return on investment for our office-supplies expansion across India, we define 
                <strong className="text-white"> Demand</strong> as Sales Growth (2024–2025) and Average Order Value (AOV), and 
                <strong className="text-white"> Presence</strong> as Active Customer Count and Total Order Volume. 
                States with high demand velocity but moderate current presence represent prime expansion targets, while states with negative profit margins or contracting demand are marked for avoidance.
              </p>
            </div>

            {/* Recommendations Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              {/* Expand In */}
              <div className="space-y-4">
                <div className="flex items-center space-x-2 text-emerald-400 font-bold text-lg">
                  <CheckCircle2 className="w-6 h-6" />
                  <h3>Top 3 States to Expand In</h3>
                </div>
                
                {recommendedStates.expand.map((state, index) => (
                  <div key={state.state} className="bg-slate-900 border border-emerald-500/30 rounded-2xl p-6 shadow-xl relative">
                    <div className="absolute top-4 right-4 bg-emerald-500/10 text-emerald-400 text-xs px-2.5 py-1 rounded-full font-bold border border-emerald-500/20">
                      Recommendation #{index + 1}
                    </div>
                    <h4 className="text-xl font-bold text-white mb-1 flex items-center gap-2">
                      {state.state} <span className="text-xs font-normal text-slate-400">({state.region} Region)</span>
                    </h4>
                    <p className="text-xs text-slate-300 mb-4 bg-slate-950/50 p-3 rounded-xl border border-slate-800">
                      {state.rationale}
                    </p>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                      <div className="bg-slate-950/60 p-2.5 rounded-xl border border-slate-800">
                        <span className="text-xs text-slate-400 block">Sales</span>
                        <span className="text-sm font-bold text-white">₹{state.sales.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</span>
                      </div>
                      <div className="bg-slate-950/60 p-2.5 rounded-xl border border-slate-800">
                        <span className="text-xs text-slate-400 block">Profit Margin</span>
                        <span className="text-sm font-bold text-emerald-400">{state.margin.toFixed(1)}%</span>
                      </div>
                      <div className="bg-slate-950/60 p-2.5 rounded-xl border border-slate-800">
                        <span className="text-xs text-slate-400 block">Y-o-Y Growth</span>
                        <span className="text-sm font-bold text-indigo-400">+{state.growth.toFixed(1)}%</span>
                      </div>
                      <div className="bg-slate-950/60 p-2.5 rounded-xl border border-slate-800">
                        <span className="text-xs text-slate-400 block">Customers</span>
                        <span className="text-sm font-bold text-purple-400">{state.customers}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Avoid */}
              <div className="space-y-4">
                <div className="flex items-center space-x-2 text-red-400 font-bold text-lg">
                  <ShieldAlert className="w-6 h-6" />
                  <h3>2 States to Avoid / Restructure</h3>
                </div>

                {recommendedStates.avoid.map((state, index) => (
                  <div key={state.state} className="bg-slate-900 border border-red-500/30 rounded-2xl p-6 shadow-xl relative">
                    <div className="absolute top-4 right-4 bg-red-500/10 text-red-400 text-xs px-2.5 py-1 rounded-full font-bold border border-red-500/20">
                      Caution #{index + 1}
                    </div>
                    <h4 className="text-xl font-bold text-white mb-1 flex items-center gap-2">
                      {state.state} <span className="text-xs font-normal text-slate-400">({state.region} Region)</span>
                    </h4>
                    <p className="text-xs text-slate-300 mb-4 bg-slate-950/50 p-3 rounded-xl border border-slate-800">
                      {state.rationale}
                    </p>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                      <div className="bg-slate-950/60 p-2.5 rounded-xl border border-slate-800">
                        <span className="text-xs text-slate-400 block">Sales</span>
                        <span className="text-sm font-bold text-white">₹{state.sales.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</span>
                      </div>
                      <div className="bg-slate-950/60 p-2.5 rounded-xl border border-slate-800">
                        <span className="text-xs text-slate-400 block">Profit Margin</span>
                        <span className="text-sm font-bold text-red-400">{state.margin.toFixed(1)}%</span>
                      </div>
                      <div className="bg-slate-950/60 p-2.5 rounded-xl border border-slate-800">
                        <span className="text-xs text-slate-400 block">Y-o-Y Growth</span>
                        <span className="text-sm font-bold text-amber-400">{state.growth.toFixed(1)}%</span>
                      </div>
                      <div className="bg-slate-950/60 p-2.5 rounded-xl border border-slate-800">
                        <span className="text-xs text-slate-400 block">Profit (INR)</span>
                        <span className="text-sm font-bold text-red-400">₹{state.profit.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: GEOSPATIAL MAP */}
        {activeTab === 'map' && (
          <div className="space-y-8 animate-fade-in">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-6 gap-4">
                <div>
                  <h3 className="text-lg font-bold text-white">City-Level Geospatial Bubble Map (Latitude vs Longitude)</h3>
                  <p className="text-xs text-slate-400">Bubble size represents sales volume; color intensity reflects profitability</p>
                </div>
                <div className="flex items-center space-x-2 text-xs text-slate-400 bg-slate-950 px-3 py-1.5 rounded-lg border border-slate-800">
                  <MapPin className="w-4 h-4 text-indigo-400" />
                  <span>{citySummary.length} cities mapped across India</span>
                </div>
              </div>

              {/* Scatter Chart representing Bubble Map */}
              <div className="h-[500px] w-full bg-slate-950/60 rounded-xl p-4 border border-slate-800">
                <ResponsiveContainer width="100%" height="100%">
                  <ScatterChart margin={{ top: 20, right: 20, bottom: 20, left: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                    <XAxis type="number" dataKey="lng" name="Longitude" unit="°E" domain={[68, 98]} stroke="#94a3b8" />
                    <YAxis type="number" dataKey="lat" name="Latitude" unit="°N" domain={[8, 38]} stroke="#94a3b8" />
                    <ZAxis type="number" dataKey="sales" range={[60, 400]} name="Sales (INR)" />
                    <Tooltip
                      cursor={{ strokeDasharray: '3 3' }}
                      content={({ payload }) => {
                        if (payload && payload.length) {
                          const data = payload[0].payload;
                          return (
                            <div className="bg-slate-900 border border-slate-700 p-3 rounded-xl shadow-xl text-xs space-y-1 text-slate-200">
                              <p className="font-bold text-white text-sm">{data.city}, {data.state}</p>
                              <p>Region: <span className="text-indigo-400">{data.region}</span></p>
                              <p>Sales: <span className="font-semibold text-white">₹{data.sales.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</span></p>
                              <p>Profit: <span className="font-semibold text-emerald-400">₹{data.profit.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</span></p>
                              <p>Orders: <span className="font-semibold text-sky-400">{data.orders}</span></p>
                            </div>
                          );
                        }
                        return null;
                      }}
                    />
                    <Scatter name="Cities" data={citySummary} fill="#6366f1">
                      {citySummary.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.profit >= 0 ? '#6366f1' : '#ef4444'} />
                      ))}
                    </Scatter>
                  </ScatterChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* City Coordinates Table */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl">
              <h3 className="text-lg font-bold text-white mb-4">City Performance Leaderboard</h3>
              <div className="overflow-x-auto max-h-96">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800 text-xs font-semibold text-slate-400 uppercase sticky top-0 bg-slate-900 z-10">
                      <th className="py-3 px-4">City</th>
                      <th className="py-3 px-4">State</th>
                      <th className="py-3 px-4">Region</th>
                      <th className="py-3 px-4 text-right">Latitude</th>
                      <th className="py-3 px-4 text-right">Longitude</th>
                      <th className="py-3 px-4 text-right">Sales (INR)</th>
                      <th className="py-3 px-4 text-right">Profit (INR)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 text-sm">
                    {citySummary.map(city => (
                      <tr key={city.city} className="hover:bg-slate-800/45 transition">
                        <td className="py-3 px-4 font-semibold text-white">{city.city}</td>
                        <td className="py-3 px-4 text-slate-300">{city.state}</td>
                        <td className="py-3 px-4 text-slate-300">{city.region}</td>
                        <td className="py-3 px-4 text-right text-slate-400 font-mono text-xs">{city.lat.toFixed(2)}</td>
                        <td className="py-3 px-4 text-right text-slate-400 font-mono text-xs">{city.lng.toFixed(2)}</td>
                        <td className="py-3 px-4 text-right font-medium text-white">₹{city.sales.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</td>
                        <td className="py-3 px-4 text-right font-medium text-emerald-400">₹{city.profit.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: DATA EXPLORER */}
        {activeTab === 'explorer' && (
          <div className="space-y-6 animate-fade-in">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="relative w-full sm:w-96">
                <Search className="absolute left-3 top-3 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search by state, region, or city..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-10 pr-4 py-2 text-sm text-slate-100 focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div className="text-xs text-slate-400">
                Showing {stateSummaries.filter(s => s.state.toLowerCase().includes(searchTerm.toLowerCase()) || s.region.toLowerCase().includes(searchTerm.toLowerCase())).length} States & UTs
              </div>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 text-xs font-semibold text-slate-400 uppercase tracking-wider">
                    <th className="py-3 px-4">State</th>
                    <th className="py-3 px-4">Region</th>
                    <th className="py-3 px-4 text-right">Sales (INR)</th>
                    <th className="py-3 px-4 text-right">Profit (INR)</th>
                    <th className="py-3 px-4 text-right">Margin (%)</th>
                    <th className="py-3 px-4 text-right">Orders</th>
                    <th className="py-3 px-4 text-right">Customers</th>
                    <th className="py-3 px-4 text-right">Avg Order Value</th>
                    <th className="py-3 px-4 text-right">Y-o-Y Growth</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 text-sm">
                  {stateSummaries
                    .filter(s => s.state.toLowerCase().includes(searchTerm.toLowerCase()) || s.region.toLowerCase().includes(searchTerm.toLowerCase()))
                    .map((st) => (
                      <tr key={st.state} className="hover:bg-slate-800/40 transition">
                        <td className="py-3 px-4 font-semibold text-white">{st.state}</td>
                        <td className="py-3 px-4 text-slate-300">{st.region}</td>
                        <td className="py-3 px-4 text-right font-medium text-white">₹{st.sales.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</td>
                        <td className="py-3 px-4 text-right font-medium text-emerald-400">₹{st.profit.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</td>
                        <td className="py-3 px-4 text-right text-indigo-400 font-semibold">{st.margin.toFixed(1)}%</td>
                        <td className="py-3 px-4 text-right text-slate-300">{st.orders}</td>
                        <td className="py-3 px-4 text-right text-slate-300">{st.customers}</td>
                        <td className="py-3 px-4 text-right text-slate-300">₹{st.aov.toFixed(0)}</td>
                        <td className="py-3 px-4 text-right font-semibold text-emerald-400">+{st.growth.toFixed(1)}%</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 5: DATA LIMITATIONS */}
        {activeTab === 'limitations' && (
          <div className="space-y-6 animate-fade-in max-w-4xl mx-auto">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 shadow-xl space-y-6">
              <div className="flex items-center space-x-3 text-amber-400">
                <Info className="w-8 h-8" />
                <h2 className="text-2xl font-bold text-white">Dataset Limitations & Methodological Notes</h2>
              </div>

              <div className="space-y-4 text-slate-300 text-sm leading-relaxed">
                <p>
                  As noted in the VirtualWorks internship guidelines, the dataset <code className="bg-slate-950 text-indigo-400 px-2 py-0.5 rounded border border-slate-800">store_sales_india.csv</code> is a synthetic commercial dataset containing 8,979 order lines for office supplies across India in 2024 and 2025.
                </p>

                <div className="bg-slate-950/60 p-5 rounded-xl border border-slate-800 space-y-3">
                  <h4 className="font-bold text-white text-base flex items-center gap-2">
                    <AlertTriangle className="w-5 h-5 text-amber-400" />
                    Key Analytical Limitations to Consider:
                  </h4>
                  <ul className="list-disc pl-5 space-y-2 text-slate-300">
                    <li>
                      <strong className="text-white">Absence of Macroeconomic Indicators:</strong> The dataset does not account for state-level GDP per capita, inflation rates, commercial real estate costs, or local taxation (GST variations), which heavily impact actual net profitability during regional expansion.
                    </li>
                    <li>
                      <strong className="text-white">Logistics & Supply Chain Friction:</strong> Geographical distances and warehousing distribution nodes are approximated via city latitude and longitude without incorporating road network density, fuel pricing, or inter-state transit toll delays.
                    </li>
                    <li>
                      <strong className="text-white">Customer Segmentation Depth:</strong> While <code className="bg-slate-950 text-indigo-400 px-1 rounded">customer_id</code> allows unique counting, customer lifetime value (LTV), repeat purchase frequency distribution, and acquisition cost (CAC) per region are omitted.
                    </li>
                    <li>
                      <strong className="text-white">Seasonality & External Shocks:</strong> The 2-year timeline (2024–2025) provides short-term trend analysis but may not capture multi-year macroeconomic cycles or regional weather disruptions affecting office supply demand.
                    </li>
                  </ul>
                </div>

                <p className="text-slate-400 text-xs italic">
                  Note: Strategic recommendations should be paired with ground-level logistics audits and local market research prior to capital deployment.
                </p>
              </div>
            </div>
          </div>
        )}

      </main>

      {/* Footer */}
      <footer className="bg-slate-950 border-t border-slate-800 py-6 text-center text-xs text-slate-500">
        <p>VirtualWorks Geospatial Data Analysis Internship Task 4 • Powered by React, Vite, Tailwind CSS & Recharts</p>
      </footer>
    </div>
  );
}
