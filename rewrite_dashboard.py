import sys

with open('frontend/src/app/dashboard/page.tsx', 'r') as f:
    lines = f.readlines()

top_logic = "".join(lines[:286])

jsx = """
  return (
    <div className="app">
      <div className="top">
        <div>
          <div className="greeting"><span className="sun">☀️</span>Good morning{user?.name ? `, ${user.name}` : ''}</div>
          <h1>Here's your financial overview</h1>
          <div className="date">{selectedMonth ? selectedMonth : "Select Month"} ⌄</div>
        </div>
        <div className="actions">
          <div className="search">✦ Ask Monevo anything...</div>
          <button className="circle">♧</button>
          <button className="select">{selectedMonth} ⌄</button>
          <button className="outline">⇄ Transfer</button>
          <button className="primary">⊕ Add Transaction</button>
        </div>
      </div>

      <section className="summary">
        <div className="card stat"><div className="stathead"><div className="staticon">▣</div>Total Balance <span style={{marginLeft:'auto'}}>›</span></div><div className="statvalue">{formatCurrency(summary.liquid_balance)}</div><div className="delta"></div></div>
        <div className="card stat"><div className="stathead"><div className="staticon" style={{background:'#e8f1ff', color:'#3985f5'}}>⌁</div>Net Worth <span style={{marginLeft:'auto'}}>›</span></div><div className="statvalue">{formatCurrency(summary.net_worth)}</div><div className="delta"></div></div>
        <div className="card stat"><div className="stathead"><div className="staticon" style={{background:'#e7f0ff', color:'#3985f5'}}>▥</div>Total Invested <span style={{marginLeft:'auto'}}>›</span></div><div className="statvalue">{formatCurrency(summary.total_invested)}</div><div className="delta"></div></div>
        <div className="card stat"><div className="stathead"><div className="staticon" style={{background:'#fff1d9', color:'#d99516'}}>♣</div>Owed to you <span style={{marginLeft:'auto'}}>›</span></div><div className="statvalue">{formatCurrency(summary.total_owed_to_me)}</div><div className="delta"></div></div>
        <div className="card stat"><div className="stathead"><div className="staticon" style={{background:'#ffe9eb', color:'#f0444f'}}>▤</div>You owe <span style={{marginLeft:'auto'}}>›</span></div><div className="statvalue">{formatCurrency(summary.total_i_owe)}</div><div className="delta"></div></div>
      </section>

      <section className="card accounts">
        <div className="sectionhead">
          <div className="sectitle"><span className="sectionicon">▥</span>All Accounts <span className="pill">Total Balance: {formatCurrency(summary.liquid_balance)}</span></div>
          <div className="filters"><button className="filter active">All ({summary.accounts?.length || 0})</button><button className="manage">＋ Manage Accounts ›</button></div>
        </div>
        <div className="accountcols">
          <div>
            <div className="subhead"><span className="subicon">▥</span>Bank Accounts</div>
            <div className="accountlist">
              {summary.accounts?.filter((a: any) => ['savings', 'cash'].includes(a.type)).map((acc: any) => (
                <div className="account" key={acc.id}>
                  <div className="accountlogo" style={{background:'#fff0ee', color:'#d31e25'}}>●</div>
                  <div><div className="accountname">{acc.name}</div><div className="accounttype">{acc.type} Account</div></div>
                  <div className="accountamount">{formatCurrency(acc.balance)} ›</div>
                </div>
              ))}
            </div>
          </div>
          <div>
            <div className="subhead"><span style={{color:'#e99b13'}}>▤</span>Credit Cards & Pay Later</div>
            <div className="accountlist">
              {summary.accounts?.filter((a: any) => a.type === 'loan').map((acc: any) => (
                <div className="account" key={acc.id}>
                  <div className="accountlogo">●</div>
                  <div><div className="accountname">{acc.name}</div><div className="accounttype">Outstanding</div></div>
                  <div className="accountamount text-orange-500">{formatCurrency(acc.balance)} {acc.credit_limit && <div className="accountlimit">{formatCurrency(acc.credit_limit)} limit</div>}</div>
                  <span>›</span>
                </div>
              ))}
            </div>
          </div>
          <div>
            <div className="subhead"><span style={{color:'#4187f4'}}>⌁</span>Investments</div>
            <div className="accountcols" style={{gridTemplateColumns:'1fr 1fr', gap:'7px', marginTop:0}}>
              {summary.accounts?.filter((a: any) => a.type === 'investment').map((acc: any) => (
                <div className="account" key={acc.id}>
                  <div className="accountlogo" style={{background:'#e9efff', color:'#3c76e8'}}>●</div>
                  <div><div className="accountname">{acc.name}</div><div className="accounttype">{acc.asset_subclass || 'Investment'}</div></div>
                  <div className="accountamount">{formatCurrency(acc.balance)} ›</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="charts">
        <div className="card panel">
          <div className="panelhead"><div><div className="paneltitle"><span className="miniicon">⌁</span>Balance Trend</div><div className="big">{formatCurrency(summary.liquid_balance)}</div></div></div>
          <div style={{ height: '170px', width: '100%', padding: '10px 0 0 0' }}>
            {summary.balance_history && summary.balance_history.length > 0 && (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={summary.balance_history}>
                  <defs>
                    <linearGradient id="colorB" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7040f5" stopOpacity={0.2}/><stop offset="1" stopColor="#7040f5" stopOpacity={0.02}/></linearGradient>
                  </defs>
                  <Tooltip labelFormatter={(val) => { try { return format(new Date(val), 'MMM d, yyyy'); } catch(e) { return val; } }} contentStyle={{ backgroundColor: '#1c2126', borderColor: '#2a3035', borderRadius: '8px' }} />
                  <Area type="monotone" dataKey="balance" stroke="#7040f5" strokeWidth={3} fillOpacity={1} fill="url(#colorB)" />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="card panel">
          <div className="panelhead"><div><div className="paneltitle"><span className="miniicon" style={{background:'#e8f1ff', color:'#3985f5'}}>↗</span>Net Worth Trend</div><div className="big">{formatCurrency(summary.net_worth)}</div></div></div>
          <div style={{ height: '170px', width: '100%', padding: '10px 0 0 0' }}>
            {summary.balance_history && summary.balance_history.length > 0 && (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={summary.balance_history}>
                  <defs>
                    <linearGradient id="colorNW" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3985f5" stopOpacity={0.19}/><stop offset="1" stopColor="#3985f5" stopOpacity={0.02}/></linearGradient>
                  </defs>
                  <Tooltip labelFormatter={(val) => { try { return format(new Date(val), 'MMM d, yyyy'); } catch(e) { return val; } }} contentStyle={{ backgroundColor: '#1c2126', borderColor: '#2a3035', borderRadius: '8px' }} />
                  <Area type="monotone" dataKey="networth" stroke="#3985f5" strokeWidth={3} fillOpacity={1} fill="url(#colorNW)" />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="card panel">
          <div className="panelhead"><div><div className="paneltitle"><span className="miniicon">⌁</span>Monthly Overview</div><div className="panelsub">Income, Expenses, Investments & Savings</div></div></div>
          <div style={{ height: '180px', width: '100%' }}>
            {monthlyOverviewData.length > 0 && (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyOverviewData} maxBarSize={40}>
                  <Tooltip contentStyle={{ backgroundColor: '#1c2126', borderColor: '#2a3035', borderRadius: '8px' }} />
                  <Legend />
                  <Bar dataKey="expense" name="Expense" fill="#f0444f" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="income" name="Income" fill="#5ed12f" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="investment" name="Invested" fill="#70a7ff" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="savings" name="Savings" fill="#ffb43b" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="card panel expensepanel"><div className="panelhead"><div className="paneltitle"><span className="miniicon" style={{background:'#ffecef', color:'#f0444f'}}>✣</span>Expenses by Category</div><span className="view">View All ›</span></div>
          <div style={{ height: '180px', width: '100%', position: 'relative' }}>
            <div className="donutcenter" style={{position:'absolute', top:'50%', left:'50%', transform:'translate(-50%, -50%)', textAlign:'center', zIndex:10}}>
               <b style={{fontSize:'16px', color:'#fff'}}>{formatCurrency(currentMonthData.expense || 0)}</b><br/><small style={{fontSize:'10px', color:'#8d9590'}}>Total Expenses</small>
            </div>
            {categoryExpenses.length > 0 && (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={categoryExpenses} cx="50%" cy="50%" innerRadius={60} outerRadius={80} paddingAngle={2} dataKey="amount" stroke="none">
                    {categoryExpenses.map((entry, index) => <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />)}
                  </Pie>
                  <Tooltip contentStyle={{ backgroundColor: '#1c2126', borderColor: '#2a3035', borderRadius: '8px' }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <section className="card insights">
          <div className="insights-title"><span className="insights-icon">↗</span>Insights <span style={{fontWeight:500, color:'#7b8294'}}>({selectedMonth})</span></div>
          <div className="insight-grid top-row">
            <div className="metric"><div className="metric-label">Income</div><div className="metric-value green">{formatCurrency(currentMonthData.income || 0)}</div></div>
            <div className="metric"><div className="metric-label">Expenses</div><div className="metric-value red">{formatCurrency(currentMonthData.expense || 0)}</div></div>
            <div className="metric"><div className="metric-label">Net Savings</div><div className="metric-value green">{formatCurrency(currentMonthSavingsNum || 0)}</div></div>
            <div className="metric"><div className="metric-label">Savings Rate</div><div className="metric-value green">{savingsRateNum}%</div></div>
          </div>
          <div className="insight-divider"></div>
          <div className="insight-grid bottom-row">
            <div className="metric"><div className="metric-label">Avg Daily Spending</div><div className="metric-value">{formatCurrency(avgDailySpending || 0)}</div><div className="metric-sub">Over {daysInSelectedMonth} days</div></div>
            <div className="metric"><div className="metric-label">Avg Transaction Size</div><div className="metric-value">{formatCurrency(avgTxSize || 0)}</div><div className="metric-sub">Across {expenseTxCount} txs</div></div>
            <div className="metric"><div className="metric-label">Largest Expense</div><div className="metric-value red">{formatCurrency(largestExpense.amount || 0)}</div><div className="metric-sub truncate">{largestExpense.description || 'N/A'}</div></div>
            <div className="metric"><div className="metric-label">Most Frequent</div><div className="metric-value text-value">{mostFreqCategory}</div><div className="metric-sub">{categoryTxCountMap.get(mostFreqCategory) || 0} txs</div></div>
          </div>
        </section>
      </section>

      <section className="card historical-trends">
        <div className="historical-title">Historical Trends</div>
        <div className="historical-subtitle">Compare your performance over the last 6 months</div>
        <div className="historical-tabs">
          <button className="historical-tab active">Expenses</button>
          <button className="historical-tab">Income</button>
          <button className="historical-tab">Savings</button>
          <button className="historical-tab">Investments</button>
        </div>
        <div style={{ height: '200px', width: '100%', marginTop: '20px' }}>
          {historicalMonthlyData.length > 0 && (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={historicalMonthlyData} maxBarSize={40}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#2a3035" />
                <XAxis dataKey="month" stroke="#8d9590" tick={{ fill: '#8d9590' }} fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="#8d9590" tick={{ fill: '#8d9590' }} fontSize={12} tickLine={false} axisLine={false} tickFormatter={(value) => formatCurrency(value)} />
                <Tooltip contentStyle={{ backgroundColor: '#1c2126', borderColor: '#2a3035', borderRadius: '8px' }} />
                <Bar dataKey="expense" name="Expense" fill="#f0444f" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </section>

      <section className="card transactions">
        <div className="txhead"><div className="paneltitle"><span className="miniicon" style={{background:'#e9f7ff', color:'#1683bb'}}>▣</span>Recent Transactions</div><span className="view">View All ›</span></div>
        <table className="table"><thead><tr><th>Date</th><th>Description</th><th>Category</th><th>Amount</th></tr></thead>
        <tbody>
          {displayTransactions.slice(0, 5).map((tx: any) => (
            <tr key={tx.id}>
              <td>{format(new Date(tx.date), 'MMM d, h:mm a')}</td>
              <td className="desc">{tx.description}</td>
              <td className="cat">{tx.category}</td>
              <td className={tx.type === 'expense' ? 'amountred' : 'amountgreen'}>{tx.type === 'expense' ? '-' : '+'}{formatCurrency(Math.abs(tx.amount))}</td>
            </tr>
          ))}
        </tbody></table>
      </section>

    </div>
  );
}
"""

with open('frontend/src/app/dashboard/page.tsx', 'w') as f:
    f.write(top_logic)
    f.write(jsx)
