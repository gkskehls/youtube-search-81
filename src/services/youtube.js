export const searchVideos = async (query) => {
    if (!query || !query.trim()) {
        return [];
    }

    const response = await fetch(`/api/youtube/search?q=${encodeURIComponent(query.trim())}`);
    if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || '검색 결과를 불러오지 못했습니다.');
    }

    const data = await response.json();
    return data.items || [];
};

export const getPopularVideos = async () => {
    const response = await fetch('/api/youtube/popular');
    if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || '인기 동영상을 불러오지 못했습니다.');
    }

    const data = await response.json();
    return data.items || [];
};

export const getVideoDetails = async (videoId) => {
    if (!videoId) return null;

    try {
        const response = await fetch(`/api/youtube/video/${encodeURIComponent(videoId)}`);
        if (!response.ok) {
            return null;
        }
        const data = await response.json();
        return data.item || null;
    } catch {
        return null;
    }
};

export const getChannelDetails = async (channelIdOrHandle) => {
    if (!channelIdOrHandle) return null;

    const response = await fetch(`/api/youtube/channel/${encodeURIComponent(channelIdOrHandle)}`);
    if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || '채널 정보를 불러오지 못했습니다.');
    }

    const data = await response.json();
    return data.channel || null;
};
