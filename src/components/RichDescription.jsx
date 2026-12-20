import React, { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';

function toSafeHttpUrl(rawUrl) {
    const candidate = rawUrl.startsWith('www.') ? `https://${rawUrl}` : rawUrl;
    try {
        const parsed = new URL(candidate);
        if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
            return parsed.toString();
        }
    } catch {
        return null;
    }
    return null;
}

function parseTimestampToSeconds(timestamp) {
    const parts = timestamp.split(':').map((n) => Number(n));
    if (parts.some((n) => Number.isNaN(n))) return null;
    if (parts.length === 2) {
        const [minutes, seconds] = parts;
        if (seconds >= 60) return null;
        return minutes * 60 + seconds;
    }
    if (parts.length === 3) {
        const [hours, minutes, seconds] = parts;
        if (minutes >= 60 || seconds >= 60) return null;
        return hours * 3600 + minutes * 60 + seconds;
    }
    return null;
}

const TOKEN_REGEX =
    /(https?:\/\/[^\s<>()]+|www\.[^\s<>()]+|(?<![\w/:])(?:\d{1,2}:)?\d{1,2}:\d{2}(?![\w:])|#[0-9A-Za-z가-힣_]+)/g;

function trimTrailingPunctuation(url) {
    const match = url.match(/^(.*?)([.,!?;:'"\]})]+)?$/);
    if (!match) return { clean: url, trailing: '' };
    return { clean: match[1] || url, trailing: match[2] || '' };
}

function renderLineTokens(line, lineIndex, onSeek) {
    const nodes = [];
    let lastIndex = 0;

    TOKEN_REGEX.lastIndex = 0;
    let match;
    let tokenIdx = 0;

    while ((match = TOKEN_REGEX.exec(line)) !== null) {
        if (match.index > lastIndex) {
            nodes.push(line.slice(lastIndex, match.index));
        }

        const rawToken = match[0];
        const key = `${lineIndex}-${tokenIdx++}`;

        if (rawToken.startsWith('http://') || rawToken.startsWith('https://') || rawToken.startsWith('www.')) {
            const { clean, trailing } = trimTrailingPunctuation(rawToken);
            const safeUrl = toSafeHttpUrl(clean);
            if (safeUrl) {
                nodes.push(
                    <a
                        key={key}
                        href={safeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-600 dark:text-blue-400 hover:underline break-all"
                    >
                        {clean}
                    </a>
                );
                if (trailing) nodes.push(trailing);
            } else {
                nodes.push(rawToken);
            }
        } else if (rawToken.startsWith('#')) {
            const tagQuery = rawToken.slice(1);
            nodes.push(
                <Link
                    key={key}
                    to={`/results?search_query=${encodeURIComponent(tagQuery)}`}
                    className="text-blue-600 dark:text-blue-400 hover:underline font-medium"
                >
                    {rawToken}
                </Link>
            );
        } else {
            const seconds = parseTimestampToSeconds(rawToken);
            if (seconds !== null && typeof onSeek === 'function') {
                nodes.push(
                    <button
                        key={key}
                        type="button"
                        onClick={() => onSeek(seconds, rawToken)}
                        className="text-blue-600 dark:text-blue-400 hover:underline font-medium tabular-nums cursor-pointer"
                        title={`${rawToken} 구간으로 이동`}
                    >
                        {rawToken}
                    </button>
                );
            } else {
                nodes.push(rawToken);
            }
        }

        lastIndex = match.index + rawToken.length;
    }

    if (lastIndex < line.length) {
        nodes.push(line.slice(lastIndex));
    }

    return nodes;
}

const RichDescription = ({ text, onSeek, collapsedLines = 4, emptyText = '설명이 없습니다.' }) => {
    const [expanded, setExpanded] = useState(false);

    const lines = useMemo(() => {
        if (!text || !text.trim()) return [];
        return text.split('\n');
    }, [text]);

    if (lines.length === 0) {
        return <p className="text-sm text-zinc-500 dark:text-zinc-400">{emptyText}</p>;
    }

    const isLong = lines.length > collapsedLines || text.length > 240;
    const visibleLines = expanded || !isLong ? lines : lines.slice(0, collapsedLines);

    return (
        <div className="text-sm leading-relaxed text-zinc-800 dark:text-zinc-200">
            <div className="whitespace-pre-wrap break-words space-y-0.5">
                {visibleLines.map((line, idx) => (
                    <div key={idx} className="min-h-[1.25rem]">
                        {line ? renderLineTokens(line, idx, onSeek) : '\u00A0'}
                    </div>
                ))}
            </div>

            {isLong && (
                <button
                    type="button"
                    onClick={() => setExpanded((prev) => !prev)}
                    className="mt-3 text-sm font-semibold text-zinc-900 dark:text-zinc-100 hover:underline cursor-pointer"
                >
                    {expanded ? '간략히' : '더보기'}
                </button>
            )}
        </div>
    );
};

export default RichDescription;
