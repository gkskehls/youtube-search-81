import React, { useState } from 'react';
import { Link } from 'react-router-dom';

const VideoCard = ({ video, hideChannelLink = false }) => {
    const [avatarError, setAvatarError] = useState(false);
    const videoId = video.id?.videoId || video.id;
    const snippet = video.snippet || {};
    const channelIdentifier = snippet.channelId || snippet.channelHandle;
    const channelLink = channelIdentifier
        ? `/channel/${encodeURIComponent(channelIdentifier)}`
        : `/results?search_query=${encodeURIComponent(snippet.channelTitle || '')}`;
    const viewCount = video.statistics?.viewCount;
    const publishedAt = snippet.publishedAt;
    const thumbUrl = snippet.thumbnails?.medium?.url || snippet.thumbnails?.high?.url;

    return (
        <article className="group flex flex-col gap-2.5">
            <Link
                to={`/video/${encodeURIComponent(videoId)}`}
                className="relative block w-full aspect-video rounded-xl overflow-hidden bg-zinc-200 dark:bg-zinc-800"
            >
                {thumbUrl && (
                    <img
                        src={thumbUrl}
                        alt={snippet.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
                    />
                )}
                {snippet.duration && (
                    <span className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded bg-black/80 text-white text-xs font-medium tabular-nums">
                        {snippet.duration}
                    </span>
                )}
            </Link>

            <div className="flex items-start gap-2.5">
                {!hideChannelLink && snippet.channelAvatar && !avatarError && (
                    <Link to={channelLink} className="shrink-0 mt-0.5">
                        <img
                            src={snippet.channelAvatar}
                            alt={snippet.channelTitle}
                            referrerPolicy="no-referrer"
                            onError={() => setAvatarError(true)}
                            className="w-9 h-9 rounded-full object-cover bg-zinc-200 dark:bg-zinc-800"
                        />
                    </Link>
                )}

                <div className="min-w-0 flex-1">
                    <Link to={`/video/${encodeURIComponent(videoId)}`} className="block">
                        <h3 className="text-[15px] font-semibold leading-snug text-zinc-900 dark:text-zinc-100 group-hover:text-red-600 dark:group-hover:text-red-400 transition-colors line-clamp-2">
                            {snippet.title}
                        </h3>
                    </Link>

                    {!hideChannelLink && snippet.channelTitle && (
                        <Link
                            to={channelLink}
                            className="mt-1 inline-block text-sm text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors truncate max-w-full"
                        >
                            {snippet.channelTitle}
                        </Link>
                    )}

                    {(viewCount || publishedAt) && (
                        <div className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400 flex items-center gap-1.5 truncate tabular-nums">
                            {viewCount && <span>{viewCount}</span>}
                            {viewCount && publishedAt && <span aria-hidden="true">·</span>}
                            {publishedAt && <span>{publishedAt}</span>}
                        </div>
                    )}
                </div>
            </div>
        </article>
    );
};

export default VideoCard;
