import React, { useState, useEffect, useMemo } from 'react';

const PAGE_SIZE = 5;

function useIsMobile(breakpoint = 768) {
    const [isMobile, setIsMobile] = useState(false);

    useEffect(() => {
        const check = () => setIsMobile(window.innerWidth <= breakpoint);
        check();
        window.addEventListener('resize', check);
        return () => window.removeEventListener('resize', check);
    }, [breakpoint]);

    return isMobile;
}

function readFavorites() {
    try {
        return JSON.parse(localStorage.getItem('cryptoFavorites') || '[]');
    } catch {
        return [];
    }
}

export const CryptoTable = ({ data }) => {
    const [currentPage, setCurrentPage] = useState(1);
    const [currentFilter, setCurrentFilter] = useState('all');
    const [currentSearch, setCurrentSearch] = useState('');
    const [searchFocused, setSearchFocused] = useState(false);
    const [favorites, setFavorites] = useState(readFavorites);
    const isMobile = useIsMobile();

    useEffect(() => {
        try {
            localStorage.setItem('cryptoFavorites', JSON.stringify(favorites));
        } catch {
        }
    }, [favorites]);

    useEffect(() => {
        setCurrentPage(1);
    }, [currentSearch, currentFilter]);

    const handleFavorite = (id) => {
        setFavorites(prev =>
            prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
        );
    };

    const SPOT_TICKERS = useMemo(
        () => new Set(['BTC', 'ETH', 'BNB', 'SOL', 'USDT', 'USDC', 'ADA', 'MATIC', 'AVAX', 'LINK']),
        []
    );

    const filteredData = useMemo(() => {
        let result = [...data];
        if (currentSearch.trim()) {
            const s = currentSearch.trim().toLowerCase();
            result = result.filter(
                d =>
                    d.asset.toLowerCase().includes(s) ||
                    d.ticker.toLowerCase().includes(s)
            );
        }
        if (currentFilter === 'favorites') {
            result = result.filter(d => favorites.includes(d.id));
        } else if (currentFilter === 'spot') {
            result = result.filter(d => SPOT_TICKERS.has(d.ticker));
        }
        return result;
    }, [data, currentSearch, currentFilter, favorites, SPOT_TICKERS]);

    const pageCount = Math.max(1, Math.ceil(filteredData.length / PAGE_SIZE));
    const safePage = Math.min(currentPage, pageCount);

    const items = isMobile
        ? filteredData
        : filteredData.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

    const fallbackIcon = (ticker) =>
        `https://placehold.co/24x24/1e1e26/f0f0f5?text=${ticker}`;

    return (
        <div className="table-container">
            <div className="table-controls">
                <div className="search-box">
                    <i className="fas fa-search search-icon"></i>
                    <input
                        type="search"
                        name="crypto-asset-search-no-fill"
                        autoComplete="off"
                        autoCorrect="off"
                        autoCapitalize="off"
                        spellCheck="false"
                        data-form-type="other"
                        data-lpignore="true"
                        data-1p-ignore="true"
                        data-bwignore="true"
                        placeholder="Search assets..."
                        className="search-input crypto-search-input"
                        value={currentSearch}
                        readOnly={!searchFocused}
                        onFocus={() => setSearchFocused(true)}
                        onBlur={() => setSearchFocused(false)}
                        onChange={(e) => setCurrentSearch(e.target.value)}
                    />
                </div>
                <div className="table-tabs crypto-tabs">
                    {['all', 'spot', 'favorites'].map(tab => (
                        <div
                            key={tab}
                            className={`table-tab ${currentFilter === tab ? 'active' : ''}`}
                            onClick={() => setCurrentFilter(tab)}
                        >
                            {tab.charAt(0).toUpperCase() + tab.slice(1)}
                        </div>
                    ))}
                </div>
            </div>

            <div className="scrollable-table-wrapper">
                {isMobile ? (
                    <div className="table-card-list">
                        {items.map(item => {
                            const isFav = favorites.includes(item.id);
                            const holdingValue = item.balance * item.price;
                            return (
                                <div className="table-card" key={item.id}>
                                    <div className="table-card-row">
                                        <div className="asset">
                                            <img
                                                src={item.icon}
                                                className="asset-icon"
                                                alt={item.asset}
                                                onError={(e) => { e.target.src = fallbackIcon(item.ticker); }}
                                            />
                                            <div>
                                                <span className="asset-name">{item.asset}</span>{' '}
                                                <span className="asset-ticker">{item.ticker}</span>
                                            </div>
                                        </div>
                                        <i
                                            className={`favorite-star ${isFav ? 'fas fa-star favorited' : 'far fa-star'}`}
                                            onClick={() => handleFavorite(item.id)}
                                            style={{ cursor: 'pointer' }}
                                        />
                                    </div>
                                    <div className="table-card-row">
                                        <span className="label">Price</span>
                                        <span className="value">${item.price.toFixed(2)}</span>
                                    </div>
                                    <div className="table-card-row">
                                        <span className="label">24h</span>
                                        <span className={`value ${item.change >= 0 ? 'positive' : 'negative'}`}>
                                            {(item.change ?? 0).toFixed(2)}%
                                        </span>
                                    </div>
                                    <div className="table-card-row">
                                        <span className="label">Holdings</span>
                                        <span className="value">${holdingValue.toFixed(2)}</span>
                                    </div>
                                    <div className="table-card-row">
                                        <span className="label">Balance</span>
                                        <span className="value">{item.balance} {item.ticker}</span>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                ) : (
                    <table className="crypto-table">
                        <thead>
                            <tr>
                                <th className="w-1/4 text-left">Asset</th>
                                <th className="w-1/6 text-left">Price</th>
                                <th className="w-1/6 text-left">24h</th>
                                <th className="w-1/6 text-left">Holdings (USD)</th>
                                <th className="w-1/6 text-left">Balance (Crypto)</th>
                                <th className="w-1/12 text-left">Favorite</th>
                            </tr>
                        </thead>
                        <tbody className="crypto-table-body">
                            {items.map(item => {
                                const isFav = favorites.includes(item.id);
                                const holdingValue = item.balance * item.price;
                                return (
                                    <tr key={item.id}>
                                        <td>
                                            <div className="asset">
                                                <img
                                                    src={item.icon}
                                                    className="asset-icon"
                                                    alt={item.asset}
                                                    onError={(e) => { e.target.src = fallbackIcon(item.ticker); }}
                                                />
                                                <div>
                                                    <span className="asset-name">{item.asset}</span>{' '}
                                                    <span className="asset-ticker">{item.ticker}</span>
                                                </div>
                                            </div>
                                        </td>
                                        <td>${item.price.toFixed(2)}</td>
                                        <td className={item.change >= 0 ? 'positive' : 'negative'}>
                                            {(item.change ?? 0).toFixed(2)}%
                                        </td>
                                        <td>${holdingValue.toFixed(2)}</td>
                                        <td>{item.balance} {item.ticker}</td>
                                        <td className="text-center">
                                            <i
                                                className={`favorite-star ${isFav ? 'fas fa-star favorited' : 'far fa-star'}`}
                                                onClick={() => handleFavorite(item.id)}
                                            />
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                )}
            </div>

            {!isMobile && pageCount > 1 && (
                <div className="pagination-controls">
                    <button
                        className="pagination-button"
                        disabled={safePage === 1}
                        onClick={() => setCurrentPage(safePage - 1)}
                    >
                        Previous
                    </button>
                    {[...Array(pageCount).keys()].map(i => (
                        <button
                            key={i}
                            className={`pagination-button ${i + 1 === safePage ? 'active' : ''}`}
                            onClick={() => setCurrentPage(i + 1)}
                        >
                            {i + 1}
                        </button>
                    ))}
                    <button
                        className="pagination-button"
                        disabled={safePage === pageCount}
                        onClick={() => setCurrentPage(safePage + 1)}
                    >
                        Next
                    </button>
                </div>
            )}
        </div>
    );
};

export const TransactionTable = ({ data }) => {
    const [currentPage, setCurrentPage] = useState(1);
    const isMobile = useIsMobile();

    const pageCount = Math.max(1, Math.ceil(data.length / PAGE_SIZE));
    const safePage = Math.min(currentPage, pageCount);
    const items = isMobile
        ? data
        : data.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

    return (
        <div className="table-container">
            <div className="scrollable-table-wrapper">
                {isMobile ? (
                    <div className="table-card-list">
                        {items.map(item => (
                            <div className="table-card" key={item.id}>
                                <div className="table-card-row">
                                    <span className="label">ID</span>
                                    <span className="value">{item.id}</span>
                                </div>
                                <div className="table-card-row">
                                    <span className="label">Date</span>
                                    <span className="value">
                                        {item.date.toLocaleString(undefined, { timeZone: 'UTC' })}
                                    </span>
                                </div>
                                <div className="table-card-row">
                                    <span className="label">Asset</span>
                                    <span className="value">{item.asset}</span>
                                </div>
                                <div className="table-card-row">
                                    <span className="label">Type</span>
                                    <span className="value">{item.type}</span>
                                </div>
                                <div className="table-card-row">
                                    <span className="label">Amount</span>
                                    <span className="value">{item.amount}</span>
                                </div>
                                <div className="table-card-row">
                                    <span className="label">Fee</span>
                                    <span className="value">{item.fee}</span>
                                </div>
                                <div className="table-card-row">
                                    <span className="label">Status</span>
                                    <span className={`value status-${item.status.toLowerCase()}`}>
                                        {item.status}
                                    </span>
                                </div>
                            </div>
                        ))}
                    </div>
                ) : (
                    <table className="transaction-table">
                        <thead>
                            <tr>
                                <th>ID</th>
                                <th>Date</th>
                                <th>Asset</th>
                                <th>Type</th>
                                <th>Amount</th>
                                <th>Fee</th>
                                <th>Status</th>
                            </tr>
                        </thead>
                        <tbody className="transaction-table-body">
                            {items.map(item => (
                                <tr key={item.id}>
                                    <td>{item.id}</td>
                                    <td>{item.date.toLocaleString(undefined, { timeZone: 'UTC' })}</td>
                                    <td>
                                        <div className="asset">
                                            <img src={item.icon} className="asset-icon" alt={item.asset} />
                                            <span>{item.asset}</span>
                                        </div>
                                    </td>
                                    <td>{item.type}</td>
                                    <td>{item.amount}</td>
                                    <td>{item.fee}</td>
                                    <td className={`status-${item.status.toLowerCase()}`}>{item.status}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </div>

            {!isMobile && pageCount > 1 && (
                <div className="pagination-controls">
                    <button
                        className="pagination-button"
                        disabled={safePage === 1}
                        onClick={() => setCurrentPage(safePage - 1)}
                    >
                        Previous
                    </button>
                    {[...Array(pageCount).keys()].map(i => (
                        <button
                            key={i}
                            className={`pagination-button ${i + 1 === safePage ? 'active' : ''}`}
                            onClick={() => setCurrentPage(i + 1)}
                        >
                            {i + 1}
                        </button>
                    ))}
                    <button
                        className="pagination-button"
                        disabled={safePage === pageCount}
                        onClick={() => setCurrentPage(safePage + 1)}
                    >
                        Next
                    </button>
                </div>
            )}
        </div>
    );
};
