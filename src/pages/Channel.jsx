import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { getChannelDetails } from '../services/youtube';
import VideoCard from '../components/VideoCard';
import RichDescription from '../components/RichDescription';

const Channel = () => {
    const { channelId } = useParams();
    const navigate = useNavigate();
    const [channel, setChannel] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [bannerError, setBannerError] = useState(false);
    const [avatarError, setAvatarError] = useState(false);

    useEffect(() => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        setBannerError(false);
        setAvatarError(false);

        let active = true;
        const fetchChannel = async () => {
            try {
                setLoading(true);
                setError(null);
                const data = await getChannelDetails(channelId);
                if (active) {
                    setChannel(data);
                }
            } catch (err) {
                if (active) {
                    setError(err.message || '채널 정보를 불러오지 못했습니다.');
                }
            } finally {
                if (active) {
                    setLoading(false);
                }
            }
        };

        fetchChannel();
        return () => {
            active = false;
        };
    }, [channelId]);

    if (loading) {
        return (
            <div className="max-w-[1320px] mx-auto py-4 space-y-6 animate-pulse">
                <div className="w-full h-36 sm:h-48 rounded-2xl bg-zinc-200 dark:bg-zinc-800" />
                <div className="flex items-center gap-5">
                    <div className="w-24 h-24 rounded-full bg-zinc-200 dark:bg-zinc-800 shrink-0" />
                    <div className="space-y-3 flex-1">
                        <div className="h-7 w-56 bg-zinc-200 dark:bg-zinc-800 rounded" />
                        <div className="h-4 w-72 bg-zinc-200 dark:bg-zinc-800 rounded" />
                        <div className="h-4 w-full max-w-xl bg-zinc-200 dark:bg-zinc-800 rounded" />
                    </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 pt-4">
                    {Array.from({ length: 8 }).map((_, i) => (
                        <div key={i} className="space-y-2.5">
                            <div className="w-full aspect-video rounded-xl bg-zinc-200 dark:bg-zinc-800" />
                            <div className="h-4 w-5/6 bg-zinc-200 dark:bg-zinc-800 rounded" />
                            <div className="h-3 w-1/2 bg-zinc-200 dark:bg-zinc-800 rounded" />
                        </div>
                    ))}
                </div>
            </div>
        );
    }

    if (error || !channel) {
        return (
            <div className="max-w-lg mx-auto text-center py-16 space-y-4">
                <p className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
                    {error || '채널 정보를 찾을 수 없습니다.'}
                </p>
                <button
                    type="button"
                    onClick={() => navigate(-1)}
                    className="px-5 py-2.5 rounded-full bg-zinc-900 text-white dark:bg-white dark:text-zinc-900 text-sm font-semibold hover:opacity-90 transition-opacity cursor-pointer"
                >
                    이전 페이지로 돌아가기
                </button>
            </div>
        );
    }

    const initial = (channel.title || 'C').trim().charAt(0).toUpperCase();
    const metaParts = [channel.handle, channel.subscriberCount, channel.videoCount].filter(Boolean);

    return (
        <div className="max-w-[1320px] mx-auto py-2">
            {/* 채널 배너 */}
            {channel.banner && !bannerError && (
                <div className="w-full aspect-[6/1] min-h-[100px] max-h-[210px] rounded-2xl overflow-hidden bg-zinc-200 dark:bg-zinc-800 mb-6">
                    <img
                        src={channel.banner}
                        alt={`${channel.title} 배너`}
                        referrerPolicy="no-referrer"
                        onError={() => setBannerError(true)}
                        className="w-full h-full object-cover"
                    />
                </div>
            )}

            {/* 채널 프로필 헤더 */}
            <section className="flex flex-col sm:flex-row sm:items-start gap-5 pb-6 border-b border-zinc-200 dark:border-zinc-800">
                {channel.avatar && !avatarError ? (
                    <img
                        src={channel.avatar}
                        alt={channel.title}
                        referrerPolicy="no-referrer"
                        onError={() => setAvatarError(true)}
                        className="w-20 h-20 sm:w-28 sm:h-28 rounded-full object-cover shrink-0 bg-zinc-200 dark:bg-zinc-800"
                    />
                ) : (
                    <div className="w-20 h-20 sm:w-28 sm:h-28 rounded-full bg-zinc-200 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 font-bold text-3xl flex items-center justify-center shrink-0">
                        {initial}
                    </div>
                )}

                <div className="min-w-0 flex-1 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
                            {channel.title}
                        </h1>
                        <a
                            href={channel.youtubeUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-4 py-2 rounded-full text-sm font-semibold whitespace-nowrap shrink-0 bg-red-600 text-white hover:bg-red-700 transition-colors"
                        >
                            YouTube에서 열기 ↗
                        </a>
                    </div>

                    {metaParts.length > 0 && (
                        <div className="flex flex-wrap items-center gap-2 text-sm text-zinc-600 dark:text-zinc-400 tabular-nums">
                            {metaParts.map((part, idx) => (
                                <React.Fragment key={idx}>
                                    {idx > 0 && <span aria-hidden="true">·</span>}
                                    <span>{part}</span>
                                </React.Fragment>
                            ))}
                        </div>
                    )}

                    {channel.description && (
                        <div className="max-w-3xl pt-1">
                            <RichDescription
                                text={channel.description}
                                collapsedLines={2}
                                emptyText=""
                            />
                        </div>
                    )}
                </div>
            </section>

            {/* 업로드 동영상 목록 */}
            <section className="mt-6">
                <div className="flex items-center justify-between mb-4">
                    <h2 className="text-lg font-bold text-zinc-900 dark:text-zinc-100">
                        동영상
                    </h2>
                    <span className="text-sm text-zinc-500 dark:text-zinc-400 tabular-nums">
                        {channel.videos.length}개
                    </span>
                </div>

                {channel.videos.length === 0 ? (
                    <div className="py-12 text-center text-sm text-zinc-500 dark:text-zinc-400">
                        표시할 동영상이 없습니다.
                    </div>
                ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-5 gap-y-7">
                        {channel.videos.map((video) => (
                            <VideoCard
                                key={video.id?.videoId || video.id}
                                video={video}
                                hideChannelLink
                            />
                        ))}
                    </div>
                )}
            </section>
        </div>
    );
};

export default Channel;
