const YOUTUBE_API_BASE = 'https://www.googleapis.com/youtube/v3';
const CLIENT_API_KEY = import.meta.env?.VITE_YOUTUBE_API_KEY?.trim() || '';

const STATIC_HOSTING_ERROR =
    '현재 정적 호스팅(Firebase Hosting) 환경에서는 API 서버가 실행되지 않습니다. GitHub Secrets에 VITE_YOUTUBE_API_KEY를 등록하거나 AI Studio Publish로 배포해 주세요.';

async function fetchBackendJson(url) {
    try {
        const response = await fetch(url, {
            headers: { Accept: 'application/json' },
        });
        const contentType = response.headers.get('content-type') || '';

        if (!contentType.toLowerCase().includes('application/json')) {
            return { unavailable: true, data: null };
        }

        const data = await response.json();
        if (!response.ok) {
            throw new Error(data?.error || '요청을 처리하지 못했습니다.');
        }

        return { unavailable: false, data };
    } catch (err) {
        if (err instanceof SyntaxError) {
            return { unavailable: true, data: null };
        }
        throw err;
    }
}

async function fetchYouTubeApi(endpoint, params) {
    if (!CLIENT_API_KEY) {
        throw new Error(STATIC_HOSTING_ERROR);
    }

    const searchParams = new URLSearchParams({
        ...params,
        key: CLIENT_API_KEY,
    });
    const response = await fetch(`${YOUTUBE_API_BASE}/${endpoint}?${searchParams.toString()}`);
    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
        throw new Error(data?.error?.message || 'YouTube API 요청에 실패했습니다.');
    }

    return data;
}

function formatKoreanCount(raw, unit) {
    const num = Number(raw);
    if (!Number.isFinite(num) || num <= 0) return '';
    if (num >= 100000000) return `${(num / 100000000).toFixed(1).replace(/\.0$/, '')}억${unit}`;
    if (num >= 10000) return `${(num / 10000).toFixed(1).replace(/\.0$/, '')}만${unit}`;
    if (num >= 1000) return `${(num / 1000).toFixed(1).replace(/\.0$/, '')}천${unit}`;
    return `${num.toLocaleString('ko-KR')}${unit}`;
}

function decodeHtmlEntities(str) {
    if (typeof str !== 'string') return '';
    return str
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'");
}

function formatDateText(rawDate) {
    if (!rawDate) return '';
    if (/^\d{4}-\d{2}-\d{2}T/.test(rawDate)) {
        const parsed = new Date(rawDate);
        if (!Number.isNaN(parsed.getTime())) {
            return parsed.toLocaleDateString('ko-KR');
        }
    }
    return rawDate;
}

function normalizeApiVideoItem(item) {
    return {
        ...item,
        snippet: {
            ...item.snippet,
            title: decodeHtmlEntities(item.snippet?.title || ''),
            channelTitle: decodeHtmlEntities(item.snippet?.channelTitle || ''),
            publishedAt: formatDateText(item.snippet?.publishedAt),
        },
        statistics: item.statistics?.viewCount
            ? {
                  ...item.statistics,
                  viewCount: `조회수 ${formatKoreanCount(item.statistics.viewCount, '회')}`,
              }
            : item.statistics,
    };
}

export const searchVideos = async (query) => {
    if (!query || !query.trim()) {
        return [];
    }

    const trimmed = query.trim();
    const backend = await fetchBackendJson(`/api/youtube/search?q=${encodeURIComponent(trimmed)}`);
    if (!backend.unavailable) {
        return backend.data?.items || [];
    }

    const apiData = await fetchYouTubeApi('search', {
        part: 'snippet',
        maxResults: '24',
        q: trimmed,
        type: 'video',
        regionCode: 'KR',
    });
    return (apiData.items || []).map(normalizeApiVideoItem);
};

export const getPopularVideos = async () => {
    const backend = await fetchBackendJson('/api/youtube/popular');
    if (!backend.unavailable) {
        return backend.data?.items || [];
    }

    const apiData = await fetchYouTubeApi('videos', {
        part: 'snippet,statistics',
        chart: 'mostPopular',
        maxResults: '24',
        regionCode: 'KR',
    });
    return (apiData.items || []).map(normalizeApiVideoItem);
};

export const getVideoDetails = async (videoId) => {
    if (!videoId) return null;

    const backend = await fetchBackendJson(`/api/youtube/video/${encodeURIComponent(videoId)}`);
    if (!backend.unavailable) {
        return backend.data?.item || null;
    }

    if (!CLIENT_API_KEY) {
        return null;
    }

    try {
        const videoData = await fetchYouTubeApi('videos', {
            part: 'snippet,statistics',
            id: videoId,
        });
        const item = videoData.items?.[0];
        if (!item) return null;

        let channelAvatar;
        let channelSubscriberCount;
        let channelHandle;
        let relatedVideos = [];

        const channelId = item.snippet?.channelId;
        const [channelRes, relatedRes] = await Promise.all([
            channelId
                ? fetchYouTubeApi('channels', {
                      part: 'snippet,statistics',
                      id: channelId,
                  }).catch(() => null)
                : Promise.resolve(null),
            item.snippet?.title
                ? fetchYouTubeApi('search', {
                      part: 'snippet',
                      type: 'video',
                      maxResults: '12',
                      q: item.snippet.channelTitle || item.snippet.title.slice(0, 40),
                      regionCode: 'KR',
                  }).catch(() => null)
                : Promise.resolve(null),
        ]);

        const ch = channelRes?.items?.[0];
        if (ch) {
            channelAvatar =
                ch.snippet?.thumbnails?.medium?.url || ch.snippet?.thumbnails?.default?.url;
            channelHandle = ch.snippet?.customUrl || undefined;
            if (ch.statistics?.subscriberCount) {
                channelSubscriberCount = `구독자 ${formatKoreanCount(
                    ch.statistics.subscriberCount,
                    '명'
                )}`;
            }
        }

        if (relatedRes?.items?.length) {
            relatedVideos = relatedRes.items
                .filter((v) => (v.id?.videoId || v.id) !== videoId)
                .map(normalizeApiVideoItem);
        }

        return {
            ...item,
            snippet: {
                ...item.snippet,
                title: decodeHtmlEntities(item.snippet?.title || ''),
                channelTitle: decodeHtmlEntities(item.snippet?.channelTitle || ''),
                channelAvatar,
                channelSubscriberCount,
                channelHandle,
            },
            statistics: item.statistics?.viewCount
                ? {
                      ...item.statistics,
                      viewCount: `조회수 ${formatKoreanCount(item.statistics.viewCount, '회')}`,
                  }
                : item.statistics,
            relatedVideos,
        };
    } catch {
        return null;
    }
};

export const getChannelDetails = async (channelIdOrHandle) => {
    if (!channelIdOrHandle) return null;

    const backend = await fetchBackendJson(
        `/api/youtube/channel/${encodeURIComponent(channelIdOrHandle)}`
    );
    if (!backend.unavailable) {
        return backend.data?.channel || null;
    }

    const isHandle = channelIdOrHandle.startsWith('@');
    const channelData = await fetchYouTubeApi('channels', {
        part: 'snippet,statistics,brandingSettings',
        ...(isHandle ? { forHandle: channelIdOrHandle } : { id: channelIdOrHandle }),
    });

    const ch = channelData.items?.[0];
    if (!ch) {
        throw new Error('채널 정보를 찾을 수 없습니다.');
    }

    const videosData = await fetchYouTubeApi('search', {
        part: 'snippet',
        channelId: ch.id,
        order: 'date',
        type: 'video',
        maxResults: '24',
    });

    const handle = ch.snippet?.customUrl || (isHandle ? channelIdOrHandle : '');
    return {
        id: ch.id,
        handle,
        title: decodeHtmlEntities(ch.snippet?.title || channelIdOrHandle),
        description: ch.snippet?.description || '',
        avatar:
            ch.snippet?.thumbnails?.high?.url ||
            ch.snippet?.thumbnails?.medium?.url ||
            ch.snippet?.thumbnails?.default?.url ||
            '',
        banner: ch.brandingSettings?.image?.bannerExternalUrl || '',
        subscriberCount: ch.statistics?.subscriberCount
            ? `구독자 ${formatKoreanCount(ch.statistics.subscriberCount, '명')}`
            : '',
        videoCount: ch.statistics?.videoCount
            ? `동영상 ${formatKoreanCount(ch.statistics.videoCount, '개')}`
            : '',
        youtubeUrl: `https://www.youtube.com/channel/${encodeURIComponent(ch.id)}`,
        videos: (videosData.items || []).map(normalizeApiVideoItem),
    };
};
