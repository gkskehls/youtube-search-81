import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';

const POPULAR_SUGGESTIONS = [
    '뉴진스',
    '아이브',
    '피식대학',
    'Lo-fi 코딩 음악',
    'React 개발 강의',
    '여행 브이로그',
    '침착맨',
    '요리 레시피',
    '숏폼 모음',
    'ASMR 수면음악'
];

const SearchBar = () => {
    const [keyword, setKeyword] = useState('');
    const [recentSearches, setRecentSearches] = useState([]);
    const [liveSuggestions, setLiveSuggestions] = useState([]);
    const [isOpen, setIsOpen] = useState(false);
    const [selectedIndex, setSelectedIndex] = useState(-1);
    const containerRef = useRef(null);
    const inputRef = useRef(null);
    const navigate = useNavigate();

    useEffect(() => {
        try {
            const saved = localStorage.getItem('youtube_recent_searches');
            if (saved) {
                setRecentSearches(JSON.parse(saved));
            }
        } catch (e) {
            console.error('최근 검색어 로드 실패:', e);
        }
    }, []);

    useEffect(() => {
        if (!keyword.trim()) {
            setLiveSuggestions([]);
            return;
        }

        const query = keyword.toLowerCase();
        const matched = POPULAR_SUGGESTIONS.filter((s) => s.toLowerCase().includes(query));

        const suggestions = [
            ...matched,
            `${keyword} 노래`,
            `${keyword} 교차편집`,
            `${keyword} 하이라이트`,
            `${keyword} 모음`
        ].slice(0, 6);

        setLiveSuggestions(suggestions);
    }, [keyword]);

    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.key === '/' && document.activeElement !== inputRef.current) {
                e.preventDefault();
                inputRef.current?.focus();
                setIsOpen(true);
            } else if (e.key === 'Escape') {
                setIsOpen(false);
                inputRef.current?.blur();
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, []);

    useEffect(() => {
        const handleClickOutside = (e) => {
            if (containerRef.current && !containerRef.current.contains(e.target)) {
                setIsOpen(false);
            }
        };

        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const saveSearch = (term) => {
        const trimmed = term.trim();
        if (!trimmed) return;

        const updated = [trimmed, ...recentSearches.filter((item) => item !== trimmed)].slice(0, 10);
        setRecentSearches(updated);
        try {
            localStorage.setItem('youtube_recent_searches', JSON.stringify(updated));
        } catch (e) {
            console.error('최근 검색어 저장 실패:', e);
        }
    };

    const handleDeleteRecent = (e, itemToDelete) => {
        e.stopPropagation();
        const updated = recentSearches.filter((item) => item !== itemToDelete);
        setRecentSearches(updated);
        try {
            localStorage.setItem('youtube_recent_searches', JSON.stringify(updated));
        } catch (err) {
            console.error('최근 검색어 업데이트 실패:', err);
        }
    };

    const handleClearAll = (e) => {
        e.stopPropagation();
        setRecentSearches([]);
        try {
            localStorage.removeItem('youtube_recent_searches');
        } catch (err) {
            console.error('최근 검색어 전체 삭제 실패:', err);
        }
    };

    const performSearch = (query) => {
        const trimmed = query.trim();
        if (trimmed) {
            saveSearch(trimmed);
            setKeyword(trimmed);
            setIsOpen(false);
            navigate(`/results?search_query=${encodeURIComponent(trimmed)}`);
        }
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        performSearch(keyword);
    };

    const handleInputKeyDown = (e) => {
        const totalItems = liveSuggestions.length > 0 ? liveSuggestions.length : recentSearches.length;
        if (totalItems === 0 || !isOpen) return;

        if (e.key === 'ArrowDown') {
            e.preventDefault();
            setSelectedIndex((prev) => (prev < totalItems - 1 ? prev + 1 : 0));
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setSelectedIndex((prev) => (prev > 0 ? prev - 1 : totalItems - 1));
        } else if (e.key === 'Enter' && selectedIndex >= 0) {
            e.preventDefault();
            const target = liveSuggestions.length > 0 ? liveSuggestions[selectedIndex] : recentSearches[selectedIndex];
            if (target) performSearch(target);
        }
    };

    return (
        <div ref={containerRef} className="relative flex-1 max-w-[600px] mx-auto">
            <form onSubmit={handleSubmit} className="flex items-center w-full">
                {/* 검색어 입력 영역 */}
                <div className="relative flex items-center flex-1 bg-white dark:bg-[#0f0f0f] border border-gray-300 dark:border-gray-700 rounded-l-full px-4 h-10 focus-within:border-red-500 focus-within:shadow-sm transition-all">
                    <input
                        ref={inputRef}
                        type="text"
                        placeholder="검색... ('/' 단축키)"
                        value={keyword}
                        onChange={(e) => {
                            setKeyword(e.target.value);
                            setSelectedIndex(-1);
                            if (!isOpen) setIsOpen(true);
                        }}
                        onFocus={() => setIsOpen(true)}
                        onKeyDown={handleInputKeyDown}
                        className="w-full bg-transparent outline-none text-base dark:text-white placeholder-gray-500 pr-14"
                    />
                    <div className="absolute right-3 flex items-center gap-1.5">
                        {keyword && (
                            <button
                                type="button"
                                onClick={() => {
                                    setKeyword('');
                                    setSelectedIndex(-1);
                                    inputRef.current?.focus();
                                }}
                                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 text-xs px-1"
                                title="검색어 지우기"
                            >
                                ✕
                            </button>
                        )}
                        <kbd className="hidden sm:inline-block px-1.5 py-0.5 text-[10px] font-semibold text-gray-400 bg-gray-100 dark:bg-zinc-800 dark:text-zinc-400 border border-gray-200 dark:border-zinc-700 rounded">
                            /
                        </kbd>
                    </div>
                </div>

                {/* 검색 버튼 */}
                <button
                    type="submit"
                    aria-label="Search"
                    className="bg-gray-50 dark:bg-[#222222] border border-l-0 border-gray-300 dark:border-gray-700 rounded-r-full px-5 h-10 hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors flex items-center justify-center"
                >
                    <span className="text-lg opacity-70">🔍</span>
                </button>
            </form>

            {/* 추천 검색어 & 최근 검색어 드롭다운 */}
            {isOpen && (
                <div className="absolute left-0 right-0 top-full mt-1.5 bg-white dark:bg-[#1f1f1f] rounded-2xl shadow-2xl border border-gray-200 dark:border-gray-700 py-3 z-50 overflow-hidden">
                    {/* 실시간 자동완성 추천 */}
                    {keyword.trim() && liveSuggestions.length > 0 && (
                        <div className="mb-2">
                            <div className="px-4 pb-1 text-xs font-semibold text-gray-500 dark:text-gray-400">
                                ⚡ 자동완성 추천
                            </div>
                            <div className="mt-1">
                                {liveSuggestions.map((item, idx) => (
                                    <div
                                        key={idx}
                                        onClick={() => performSearch(item)}
                                        className={`flex items-center justify-between px-4 py-2 cursor-pointer text-sm transition-colors ${
                                            selectedIndex === idx
                                                ? 'bg-red-50 text-red-600 dark:bg-red-950/40 dark:text-red-400 font-medium'
                                                : 'text-gray-800 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-zinc-800'
                                        }`}
                                    >
                                        <div className="flex items-center gap-3 truncate">
                                            <span className="text-gray-400 text-xs">🔍</span>
                                            <span className="truncate">{item}</span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* 최근 검색어 목록 */}
                    {!keyword.trim() && recentSearches.length > 0 && (
                        <div className="mb-3">
                            <div className="flex items-center justify-between px-4 pb-1 text-xs font-semibold text-gray-500 dark:text-gray-400">
                                <span>🕒 최근 검색어</span>
                                <button
                                    type="button"
                                    onClick={handleClearAll}
                                    className="text-xs text-gray-400 hover:text-red-500 dark:hover:text-red-400 transition-colors"
                                >
                                    전체 삭제
                                </button>
                            </div>
                            <div className="mt-1">
                                {recentSearches.map((item, index) => (
                                    <div
                                        key={index}
                                        onClick={() => performSearch(item)}
                                        className={`group flex items-center justify-between px-4 py-2 cursor-pointer text-sm transition-colors ${
                                            selectedIndex === index
                                                ? 'bg-red-50 text-red-600 dark:bg-red-950/40 dark:text-red-400 font-medium'
                                                : 'text-gray-800 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-zinc-800'
                                        }`}
                                    >
                                        <div className="flex items-center gap-3 truncate">
                                            <span className="text-gray-400 text-xs">🕒</span>
                                            <span className="truncate">{item}</span>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={(e) => handleDeleteRecent(e, item)}
                                            className="text-xs text-gray-400 hover:text-red-500 dark:hover:text-red-400 px-1.5 py-0.5 rounded opacity-0 group-hover:opacity-100 transition-opacity"
                                            title="삭제"
                                        >
                                            삭제
                                        </button>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* 인기 추천 키워드 태그 칩 */}
                    <div className="px-4 pt-2 border-t border-gray-100 dark:border-zinc-800">
                        <div className="text-xs font-semibold text-gray-500 dark:text-gray-400 mb-2">
                            ⭐ 인기 추천 키워드
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                            {POPULAR_SUGGESTIONS.map((tag, idx) => (
                                <button
                                    key={idx}
                                    type="button"
                                    onClick={() => performSearch(tag)}
                                    className="text-xs px-2.5 py-1 rounded-full bg-gray-100 dark:bg-zinc-800 text-gray-700 dark:text-gray-300 hover:bg-red-50 hover:text-red-600 dark:hover:bg-zinc-700 dark:hover:text-red-400 transition-colors"
                                >
                                    {tag}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default SearchBar;
