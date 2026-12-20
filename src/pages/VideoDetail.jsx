import React, { useEffect, useState, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import { getVideoDetails } from '../services/youtube';
import { useStorage } from '../context/StorageContext';
import RichDescription from '../components/RichDescription';

const VideoDetail = () => {
    const { id } = useParams();
    const [video, setVideo] = useState(null);
    const [loading, setLoading] = useState(true);
    const [avatarError, setAvatarError] = useState(false);
    const [seekNotice, setSeekNotice] = useState('');
    const iframeRef = useRef(null);
    const playerContainerRef = useRef(null);
    const seekNoticeTimerRef = useRef(null);
    const { addFavorite, removeFavorite, isFavorite } = useStorage();

    useEffect(() => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        setAvatarError(false);
        setSeekNotice('');

        let active = true;
        const fetchVideo = async () => {
            setLoading(true);
            const data = await getVideoDetails(id);
            if (active) {
                setVideo(data);
                setLoading(false);
            }
        };
        fetchVideo();

        return () => {
            active = false;
            if (seekNoticeTimerRef.current) {
                clearTimeout(seekNoticeTimerRef.current);
            }
        };
    }, [id]);

    const handleSeek = (seconds, label) => {
        const iframe = iframeRef.current;
        if (iframe && iframe.contentWindow) {
            iframe.contentWindow.postMessage(
                JSON.stringify({
                    event: 'command',
                    func: 'seekTo',
                    args: [seconds, true],
                }),
                'https://www.youtube.com'
            );
            iframe.contentWindow.postMessage(
                JSON.stringify({
                    event: 'command',
                    func: 'playVideo',
                    args: [],
                }),
                'https://www.youtube.com'
            );
        }

        if (playerContainerRef.current) {
            playerContainerRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }

        setSeekNotice(`${label} 구간으로 이동했습니다`);
        if (seekNoticeTimerRef.current) clearTimeout(seekNoticeTimerRef.current);
        seekNoticeTimerRef.current = setTimeout(() => setSeekNotice(''), 2200);
    };

    if (loading) {
        return (
            <div className="max-w-[1360px] mx-auto py-4 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] gap-6 animate-pulse">
                <div>
                    <div className="w-full aspect-video rounded-2xl bg-zinc-200 dark:bg-zinc-800" />
                    <div className="h-7 w-3/4 bg-zinc-200 dark:bg-zinc-800 rounded mt-4" />
                    <div className="flex items-center gap-3 mt-4">
                        <div className="w-11 h-11 rounded-full bg-zinc-200 dark:bg-zinc-800" />
                        <div className="space-y-2 flex-1">
                            <div className="h-4 w-40 bg-zinc-200 dark:bg-zinc-800 rounded" />
                            <div className="h-3 w-24 bg-zinc-200 dark:bg-zinc-800 rounded" />
                        </div>
                    </div>
                </div>
                <div className="space-y-3">
                    {Array.from({ length: 6 }).map((_, i) => (
                        <div key={i} className="flex gap-3">
                            <div className="w-40 aspect-video rounded-lg bg-zinc-200 dark:bg-zinc-800 shrink-0" />
                            <div className="flex-1 space-y-2">
                                <div className="h-4 w-full bg-zinc-200 dark:bg-zinc-800 rounded" />
                                <div className="h-3 w-2/3 bg-zinc-200 dark:bg-zinc-800 rounded" />
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        );
    }

    if (!video) {
        return (
            <div className="max-w-lg mx-auto text-center py-16 space-y-4">
                <p className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
                    동영상을 찾을 수 없습니다.
                </p>
                <Link
                    to="/"
                    className="inline-block px-5 py-2.5 rounded-full bg-zinc-900 text-white dark:bg-white dark:text-zinc-900 text-sm font-semibold hover:opacity-90 transition-opacity"
                >
                    홈으로 돌아가기
                </Link>
            </div>
        );
    }

    const isFav = isFavorite(id);
    const snippet = video.snippet || {};
    const rawDate = snippet.publishedAt;
    const parsedDate = rawDate ? new Date(rawDate) : null;
    const displayDate =
        parsedDate && !Number.isNaN(parsedDate.getTime())
            ? parsedDate.toLocaleDateString('ko-KR')
            : rawDate;

    const channelIdentifier = snippet.channelId || snippet.channelHandle;
    const channelLink = channelIdentifier
        ? `/channel/${encodeURIComponent(channelIdentifier)}`
        : `/results?search_query=${encodeURIComponent(snippet.channelTitle || '')}`;

    const channelInitial = (snippet.channelTitle || 'Y').trim().charAt(0).toUpperCase();
    const viewCount = video.statistics?.viewCount;
    const relatedVideos = video.relatedVideos || [];

    return (
        <div className="max-w-[1360px] mx-auto py-2 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] gap-6 items-start">
            {/* 좌측 메인 플레이어 및 동영상 정보 */}
            <div className="min-w-0">
                <div
                    ref={playerContainerRef}
                    className="relative w-full aspect-video overflow-hidden rounded-2xl bg-black shadow-sm"
                >
                    <iframe
                        ref={iframeRef}
                        className="absolute inset-0 w-full h-full"
                        src={`https://www.youtube.com/embed/${encodeURIComponent(id)}?autoplay=1&enablejsapi=1&rel=0`}
                        title={snippet.title}
                        frameBorder="0"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                        allowFullScreen
                    />
                </div>

                {seekNotice && (
                    <div
                        role="status"
                        className="mt-2.5 text-xs font-medium text-blue-600 dark:text-blue-400"
                    >
                        {seekNotice}
                    </div>
                )}

                <h1 className="mt-4 text-xl sm:text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50 leading-snug">
                    {snippet.title}
                </h1>

                {/* 채널 프로필 + 액션 버튼 바 */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-zinc-200 dark:border-zinc-800">
                    <Link
                        to={channelLink}
                        className="group flex items-center gap-3 min-w-0 rounded-xl pr-2 py-1 hover:bg-zinc-100 dark:hover:bg-zinc-800/80 transition-colors"
                    >
                        {snippet.channelAvatar && !avatarError ? (
                            <img
                                src={snippet.channelAvatar}
                                alt={snippet.channelTitle}
                                referrerPolicy="no-referrer"
                                onError={() => setAvatarError(true)}
                                className="w-11 h-11 rounded-full object-cover shrink-0 bg-zinc-200 dark:bg-zinc-800"
                            />
                        ) : (
                            <div className="w-11 h-11 rounded-full bg-zinc-200 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 font-bold text-base flex items-center justify-center shrink-0">
                                {channelInitial}
                            </div>
                        )}
                        <div className="min-w-0">
                            <div className="font-semibold text-base text-zinc-900 dark:text-zinc-100 group-hover:text-red-600 dark:group-hover:text-red-400 transition-colors truncate">
                                {snippet.channelTitle}
                            </div>
                            <div className="text-xs text-zinc-500 dark:text-zinc-400 flex items-center gap-1.5">
                                {snippet.channelSubscriberCount ? (
                                    <span>{snippet.channelSubscriberCount}</span>
                                ) : (
                                    <span>채널 프로필 보기</span>
                                )}
                                <span aria-hidden="true">›</span>
                            </div>
                        </div>
                    </Link>

                    <div className="flex items-center gap-2 shrink-0">
                        <button
                            type="button"
                            onClick={() => (isFav ? removeFavorite(id) : addFavorite(video))}
                            className={`px-4 py-2 rounded-full text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                                isFav
                                    ? 'bg-red-600 text-white hover:bg-red-700'
                                    : 'bg-zinc-100 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100 hover:bg-zinc-200 dark:hover:bg-zinc-700'
                            }`}
                        >
                            {isFav ? '★ 보관됨' : '☆ 보관함 저장'}
                        </button>
                        <a
                            href={`https://www.youtube.com/watch?v=${encodeURIComponent(id)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap shrink-0 bg-zinc-100 text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200 hover:bg-zinc-200 dark:hover:bg-zinc-700 transition-colors"
                        >
                            YouTube에서 보기 ↗
                        </a>
                    </div>
                </div>

                {/* 조회수/날짜 + 인터랙티브 설명란 */}
                <section className="mt-4 rounded-2xl bg-zinc-100/90 dark:bg-zinc-900 p-4 sm:p-5">
                    {(viewCount || displayDate) && (
                        <div className="mb-3 flex flex-wrap items-center gap-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100 tabular-nums">
                            {viewCount && <span>{viewCount}</span>}
                            {viewCount && displayDate && (
                                <span aria-hidden="true" className="text-zinc-400">
                                    ·
                                </span>
                            )}
                            {displayDate && <span>{displayDate}</span>}
                        </div>
                    )}
                    <RichDescription text={snippet.description} onSeek={handleSeek} />
                </section>
            </div>

            {/* 우측 관련 추천 동영상 사이드바 */}
            {relatedVideos.length > 0 && (
                <aside className="min-w-0">
                    <h2 className="text-base font-bold text-zinc-900 dark:text-zinc-100 mb-3">
                        관련 동영상
                    </h2>
                    <div className="space-y-3">
                        {relatedVideos.map((rel) => {
                            const relId = rel.id?.videoId || rel.id;
                            const relChannelId = rel.snippet?.channelId || rel.snippet?.channelHandle;
                            return (
                                <div key={relId} className="group flex gap-3 items-start">
                                    <Link
                                        to={`/video/${encodeURIComponent(relId)}`}
                                        className="relative w-40 aspect-video rounded-lg overflow-hidden bg-zinc-200 dark:bg-zinc-800 shrink-0"
                                    >
                                        <img
                                            src={rel.snippet?.thumbnails?.medium?.url}
                                            alt={rel.snippet?.title}
                                            referrerPolicy="no-referrer"
                                            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
                                        />
                                        {rel.snippet?.duration && (
                                            <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/80 text-white text-[11px] font-medium tabular-nums">
                                                {rel.snippet.duration}
                                            </span>
                                        )}
                                    </Link>
                                    <div className="min-w-0 flex-1">
                                        <Link
                                            to={`/video/${encodeURIComponent(relId)}`}
                                            className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 group-hover:text-red-600 dark:group-hover:text-red-400 transition-colors line-clamp-2 leading-snug"
                                        >
                                            {rel.snippet?.title}
                                        </Link>
                                        {relChannelId ? (
                                            <Link
                                                to={`/channel/${encodeURIComponent(relChannelId)}`}
                                                className="mt-1 block text-xs text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 truncate"
                                            >
                                                {rel.snippet?.channelTitle}
                                            </Link>
                                        ) : (
                                            <div className="mt-1 text-xs text-zinc-600 dark:text-zinc-400 truncate">
                                                {rel.snippet?.channelTitle}
                                            </div>
                                        )}
                                        {(rel.statistics?.viewCount || rel.snippet?.publishedAt) && (
                                            <div className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400 flex items-center gap-1.5 truncate tabular-nums">
                                                {rel.statistics?.viewCount && (
                                                    <span>{rel.statistics.viewCount}</span>
                                                )}
                                                {rel.statistics?.viewCount && rel.snippet?.publishedAt && (
                                                    <span aria-hidden="true">·</span>
                                                )}
                                                {rel.snippet?.publishedAt && (
                                                    <span>{rel.snippet.publishedAt}</span>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </aside>
            )}
        </div>
    );
};

export default VideoDetail;
