import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const YOUTUBE_API_BASE = 'https://www.googleapis.com/youtube/v3';
const YT_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
  'Accept-Language': 'ko-KR,ko;q=0.9,en-US;q=0.8,en;q=0.7',
};

const VIDEO_ID_REGEX = /^[a-zA-Z0-9_-]{6,20}$/;
const CHANNEL_ID_REGEX = /^UC[a-zA-Z0-9_-]{10,40}$/;
const CHANNEL_HANDLE_REGEX = /^@[a-zA-Z0-9._-]{2,60}$/;

interface NormalizedVideo {
  id: string | { videoId: string };
  etag: string;
  snippet: {
    title: string;
    channelTitle: string;
    channelId?: string;
    channelHandle?: string;
    channelAvatar?: string;
    channelSubscriberCount?: string;
    description: string;
    publishedAt: string;
    duration?: string;
    thumbnails: {
      medium: { url: string };
      high: { url: string };
    };
  };
  statistics?: {
    viewCount?: string;
  };
  relatedVideos?: NormalizedVideo[];
}

interface NormalizedChannel {
  id: string;
  handle: string;
  title: string;
  description: string;
  avatar: string;
  banner: string;
  subscriberCount: string;
  videoCount: string;
  youtubeUrl: string;
  videos: NormalizedVideo[];
}

function normalizeThumbnailUrl(url: string | undefined, fallbackId?: string): string {
  if (typeof url === 'string' && url.length > 0) {
    if (url.startsWith('//')) return `https:${url}`;
    if (url.startsWith('https://') || url.startsWith('http://')) return url;
  }
  return fallbackId ? `https://i.ytimg.com/vi/${fallbackId}/mqdefault.jpg` : '';
}

function extractVideosFromInitialData(data: unknown): NormalizedVideo[] {
  const results: NormalizedVideo[] = [];
  const seen = new Set<string>();

  function walk(node: unknown) {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      for (const item of node) walk(item);
      return;
    }

    const record = node as Record<string, any>;
    if (record.videoRenderer && typeof record.videoRenderer === 'object') {
      const vr = record.videoRenderer;
      const videoId = typeof vr.videoId === 'string' ? vr.videoId : '';
      if (videoId && VIDEO_ID_REGEX.test(videoId) && !seen.has(videoId)) {
        seen.add(videoId);
        const title =
          vr.title?.runs?.map((r: any) => r.text).join('') ||
          vr.title?.simpleText ||
          'Untitled Video';
        const ownerRun = vr.ownerText?.runs?.[0] || vr.longBylineText?.runs?.[0];
        const channelTitle =
          ownerRun?.text || vr.shortBylineText?.runs?.[0]?.text || 'YouTube';
        const channelId =
          ownerRun?.navigationEndpoint?.browseEndpoint?.browseId || '';
        const channelHandle =
          ownerRun?.navigationEndpoint?.browseEndpoint?.canonicalBaseUrl?.replace(/^\//, '') || '';
        const channelAvatar = normalizeThumbnailUrl(
          vr.channelThumbnailSupportedRenderers?.channelThumbnailWithLinkRenderer?.thumbnail
            ?.thumbnails?.[0]?.url
        );
        const description =
          vr.detailedMetadataSnippets?.[0]?.snippetText?.runs
            ?.map((r: any) => r.text)
            .join('') || '';
        const publishedAt = vr.publishedTimeText?.simpleText || '';
        const viewCount =
          vr.shortViewCountText?.simpleText || vr.viewCountText?.simpleText || '';
        const duration = vr.lengthText?.simpleText || '';
        const thumbs = vr.thumbnail?.thumbnails || [];
        const thumbUrl = normalizeThumbnailUrl(
          thumbs[thumbs.length - 1]?.url,
          videoId
        );

        results.push({
          id: videoId,
          etag: videoId,
          snippet: {
            title,
            channelTitle,
            channelId: CHANNEL_ID_REGEX.test(channelId) ? channelId : undefined,
            channelHandle: CHANNEL_HANDLE_REGEX.test(channelHandle) ? channelHandle : undefined,
            channelAvatar: channelAvatar || undefined,
            description,
            publishedAt,
            duration: duration || undefined,
            thumbnails: {
              medium: { url: thumbUrl },
              high: { url: thumbUrl },
            },
          },
          statistics: viewCount ? { viewCount } : undefined,
        });
      }
      return;
    }

    for (const value of Object.values(record)) {
      walk(value);
    }
  }

  walk(data);
  return results;
}

function extractLockupVideos(
  items: any[],
  defaultChannel?: { title: string; id?: string; avatar?: string }
): NormalizedVideo[] {
  const results: NormalizedVideo[] = [];
  const seen = new Set<string>();

  for (const rawItem of items) {
    const lockup =
      rawItem?.richItemRenderer?.content?.lockupViewModel ||
      rawItem?.lockupViewModel;
    const compact = rawItem?.compactVideoRenderer;
    const grid = rawItem?.gridVideoRenderer;

    if (lockup) {
      const videoId = typeof lockup.contentId === 'string' ? lockup.contentId : '';
      if (!videoId || !VIDEO_ID_REGEX.test(videoId) || seen.has(videoId)) continue;
      seen.add(videoId);

      const meta = lockup.metadata?.lockupMetadataViewModel;
      const title = meta?.title?.content || 'Untitled Video';
      const rows = meta?.metadata?.contentMetadataViewModel?.metadataRows || [];

      let channelTitle = defaultChannel?.title || '';
      let viewCount = '';
      let publishedAt = '';

      for (const row of rows) {
        const parts = row?.metadataParts || [];
        for (const part of parts) {
          const text = part?.text?.content || '';
          const aria = part?.accessibilityLabel || '';
          if (!text && !aria) continue;

          if (!channelTitle && !aria.includes('조회수') && !aria.includes('전') && !text.includes('전') && !part?.leadingIcon) {
            channelTitle = text;
          } else if (aria.includes('조회수') || text.includes('조회수')) {
            viewCount = aria || text;
          } else if (aria.includes('전') || text.includes('전') || text.includes('스트리밍') || text.includes('실시간')) {
            publishedAt = aria || text;
          } else if (!viewCount && part?.leadingIcon) {
            viewCount = aria || text;
          }
        }
      }

      const thumbs = lockup.contentImage?.thumbnailViewModel?.image?.sources || [];
      const thumbUrl = normalizeThumbnailUrl(thumbs[thumbs.length - 1]?.url, videoId);

      const overlays = lockup.contentImage?.thumbnailViewModel?.overlays || [];
      let duration = '';
      for (const ov of overlays) {
        const badges = ov?.thumbnailBottomOverlayViewModel?.badges || ov?.thumbnailOverlayBadgeViewModel?.thumbnailBadges || [];
        for (const badge of badges) {
          const badgeText = badge?.thumbnailBadgeViewModel?.text;
          if (badgeText && /^\d+:\d+/.test(badgeText)) {
            duration = badgeText;
          }
        }
      }

      results.push({
        id: videoId,
        etag: videoId,
        snippet: {
          title,
          channelTitle: channelTitle || defaultChannel?.title || 'YouTube',
          channelId: defaultChannel?.id,
          channelAvatar: defaultChannel?.avatar,
          description: '',
          publishedAt,
          duration: duration || undefined,
          thumbnails: {
            medium: { url: thumbUrl },
            high: { url: thumbUrl },
          },
        },
        statistics: viewCount ? { viewCount } : undefined,
      });
    } else if (compact) {
      const videoId = typeof compact.videoId === 'string' ? compact.videoId : '';
      if (!videoId || !VIDEO_ID_REGEX.test(videoId) || seen.has(videoId)) continue;
      seen.add(videoId);

      const ownerRun = compact.longBylineText?.runs?.[0] || compact.shortBylineText?.runs?.[0];
      const channelId = ownerRun?.navigationEndpoint?.browseEndpoint?.browseId || '';
      const thumbs = compact.thumbnail?.thumbnails || [];
      const thumbUrl = normalizeThumbnailUrl(thumbs[thumbs.length - 1]?.url, videoId);

      results.push({
        id: videoId,
        etag: videoId,
        snippet: {
          title: compact.title?.simpleText || compact.title?.runs?.map((r: any) => r.text).join('') || 'Untitled Video',
          channelTitle: ownerRun?.text || defaultChannel?.title || 'YouTube',
          channelId: CHANNEL_ID_REGEX.test(channelId) ? channelId : defaultChannel?.id,
          description: '',
          publishedAt: compact.publishedTimeText?.simpleText || '',
          duration: compact.lengthText?.simpleText || undefined,
          thumbnails: {
            medium: { url: thumbUrl },
            high: { url: thumbUrl },
          },
        },
        statistics: compact.shortViewCountText?.simpleText
          ? { viewCount: compact.shortViewCountText.simpleText }
          : undefined,
      });
    } else if (grid) {
      const videoId = typeof grid.videoId === 'string' ? grid.videoId : '';
      if (!videoId || !VIDEO_ID_REGEX.test(videoId) || seen.has(videoId)) continue;
      seen.add(videoId);

      const thumbs = grid.thumbnail?.thumbnails || [];
      const thumbUrl = normalizeThumbnailUrl(thumbs[thumbs.length - 1]?.url, videoId);

      results.push({
        id: videoId,
        etag: videoId,
        snippet: {
          title: grid.title?.simpleText || grid.title?.runs?.map((r: any) => r.text).join('') || 'Untitled Video',
          channelTitle: defaultChannel?.title || 'YouTube',
          channelId: defaultChannel?.id,
          channelAvatar: defaultChannel?.avatar,
          description: '',
          publishedAt: grid.publishedTimeText?.simpleText || '',
          thumbnails: {
            medium: { url: thumbUrl },
            high: { url: thumbUrl },
          },
        },
        statistics: grid.shortViewCountText?.simpleText
          ? { viewCount: grid.shortViewCountText.simpleText }
          : undefined,
      });
    }
  }

  return results;
}

async function scrapeYouTubeSearch(query: string): Promise<NormalizedVideo[]> {
  const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}&hl=ko&gl=KR`;
  const response = await fetch(url, { headers: YT_HEADERS });
  if (!response.ok) {
    throw new Error(`YouTube search request failed with status ${response.status}`);
  }
  const html = await response.text();
  const match = html.match(/var ytInitialData = (\{[\s\S]*?\});\s*<\/script>/);
  if (!match) {
    return [];
  }
  const initialData = JSON.parse(match[1]);
  return extractVideosFromInitialData(initialData);
}

async function scrapeYouTubeVideoDetails(videoId: string): Promise<NormalizedVideo | null> {
  const watchUrl = `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}&hl=ko&gl=KR`;
  try {
    const response = await fetch(watchUrl, { headers: YT_HEADERS });
    if (response.ok) {
      const html = await response.text();
      const match = html.match(/var ytInitialData = (\{[\s\S]*?\});\s*<\/script>/);
      if (match) {
        const data = JSON.parse(match[1]);
        const contents =
          data?.contents?.twoColumnWatchNextResults?.results?.results?.contents || [];
        const primary = contents.find((c: any) => c.videoPrimaryInfoRenderer)
          ?.videoPrimaryInfoRenderer;
        const secondary = contents.find((c: any) => c.videoSecondaryInfoRenderer)
          ?.videoSecondaryInfoRenderer;
        const owner = secondary?.owner?.videoOwnerRenderer;

        const title = primary?.title?.runs?.map((r: any) => r.text).join('') || '';
        const channelTitle = owner?.title?.runs?.[0]?.text || '';
        const rawChannelId = owner?.navigationEndpoint?.browseEndpoint?.browseId || '';
        const rawCanonical = owner?.navigationEndpoint?.browseEndpoint?.canonicalBaseUrl || '';
        const channelHandle = rawCanonical.replace(/^\//, '');
        const ownerThumbs = owner?.thumbnail?.thumbnails || [];
        const channelAvatar = normalizeThumbnailUrl(
          ownerThumbs[ownerThumbs.length - 1]?.url
        );
        const channelSubscriberCount = owner?.subscriberCountText?.simpleText || '';
        const publishedAt = primary?.dateText?.simpleText || '';
        const description =
          secondary?.attributedDescription?.content ||
          secondary?.description?.runs?.map((r: any) => r.text).join('') ||
          '';
        const viewCount =
          primary?.viewCount?.videoViewCountRenderer?.viewCount?.simpleText || '';

        const secondaryResults =
          data?.contents?.twoColumnWatchNextResults?.secondaryResults?.secondaryResults
            ?.results || [];
        const flatRelated = secondaryResults.flatMap(
          (r: any) => r.itemSectionRenderer?.contents || [r]
        );
        const relatedVideos = extractLockupVideos(flatRelated).slice(0, 12);

        if (title) {
          return {
            id: videoId,
            etag: videoId,
            snippet: {
              title,
              channelTitle: channelTitle || 'YouTube',
              channelId: CHANNEL_ID_REGEX.test(rawChannelId) ? rawChannelId : undefined,
              channelHandle: CHANNEL_HANDLE_REGEX.test(channelHandle) ? channelHandle : undefined,
              channelAvatar: channelAvatar || undefined,
              channelSubscriberCount: channelSubscriberCount || undefined,
              description,
              publishedAt,
              thumbnails: {
                medium: { url: `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg` },
                high: { url: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` },
              },
            },
            statistics: viewCount ? { viewCount } : undefined,
            relatedVideos,
          };
        }
      }
    }
  } catch {
    // Fallback to oEmbed below
  }

  try {
    const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(
      `https://www.youtube.com/watch?v=${videoId}`
    )}&format=json`;
    const oembedRes = await fetch(oembedUrl);
    if (oembedRes.ok) {
      const oembed = (await oembedRes.json()) as {
        title?: string;
        author_name?: string;
        author_url?: string;
        thumbnail_url?: string;
      };
      let channelHandle = '';
      if (oembed.author_url) {
        const handleMatch = oembed.author_url.match(/\/(@[a-zA-Z0-9._-]{2,60})/);
        if (handleMatch) channelHandle = handleMatch[1];
      }
      return {
        id: videoId,
        etag: videoId,
        snippet: {
          title: oembed.title || 'YouTube Video',
          channelTitle: oembed.author_name || 'YouTube',
          channelHandle: channelHandle || undefined,
          description: '',
          publishedAt: '',
          thumbnails: {
            medium: {
              url: normalizeThumbnailUrl(oembed.thumbnail_url, videoId),
            },
            high: {
              url: normalizeThumbnailUrl(oembed.thumbnail_url, videoId),
            },
          },
        },
        relatedVideos: [],
      };
    }
  } catch {
    // Ignore and return null
  }

  return null;
}

async function scrapeYouTubeChannel(identifier: string): Promise<NormalizedChannel | null> {
  const isChannelId = CHANNEL_ID_REGEX.test(identifier);
  const isHandle = CHANNEL_HANDLE_REGEX.test(identifier);
  if (!isChannelId && !isHandle) {
    return null;
  }

  const targetUrl = isChannelId
    ? `https://www.youtube.com/channel/${encodeURIComponent(identifier)}/videos?hl=ko&gl=KR`
    : `https://www.youtube.com/${encodeURIComponent(identifier)}/videos?hl=ko&gl=KR`;

  const response = await fetch(targetUrl, { headers: YT_HEADERS });
  if (!response.ok) {
    return null;
  }

  const html = await response.text();
  const match = html.match(/var ytInitialData = (\{[\s\S]*?\});\s*<\/script>/);
  if (!match) {
    return null;
  }

  const data = JSON.parse(match[1]);
  const meta = data?.metadata?.channelMetadataRenderer || {};
  const pageHeader = data?.header?.pageHeaderRenderer?.content?.pageHeaderViewModel;
  const c4Header = data?.header?.c4TabbedHeaderRenderer;

  const channelId =
    (typeof meta.externalId === 'string' && CHANNEL_ID_REGEX.test(meta.externalId)
      ? meta.externalId
      : isChannelId
        ? identifier
        : '') || '';

  const title =
    meta.title ||
    pageHeader?.title?.dynamicTextViewModel?.text?.content ||
    c4Header?.title ||
    identifier;

  const description =
    meta.description ||
    pageHeader?.description?.descriptionPreviewViewModel?.description?.content ||
    '';

  const avatarThumbs =
    meta.avatar?.thumbnails ||
    pageHeader?.image?.decoratedAvatarViewModel?.avatar?.avatarViewModel?.image?.sources ||
    c4Header?.avatar?.thumbnails ||
    [];
  const avatar = normalizeThumbnailUrl(avatarThumbs[avatarThumbs.length - 1]?.url);

  const bannerSources =
    pageHeader?.banner?.imageBannerViewModel?.image?.sources ||
    c4Header?.banner?.thumbnails ||
    [];
  const banner = normalizeThumbnailUrl(bannerSources[bannerSources.length - 1]?.url);

  let handle = isHandle ? identifier : '';
  let subscriberCount = c4Header?.subscriberCountText?.simpleText || '';
  let videoCount = '';

  const metaRows = pageHeader?.metadata?.contentMetadataViewModel?.metadataRows || [];
  for (const row of metaRows) {
    for (const part of row?.metadataParts || []) {
      const content = part?.text?.content || '';
      const aria = part?.accessibilityLabel || '';
      if (content.startsWith('@') && !handle) {
        handle = content;
      }
      const combined = aria || content;
      const subMatch = combined.match(/구독자\s*[^\s,및]+/);
      if (subMatch && !subscriberCount) {
        subscriberCount = subMatch[0];
      }
      const vidMatch = combined.match(/동영상\s*[^\s,]+/);
      if (vidMatch && !videoCount) {
        videoCount = vidMatch[0];
      }
    }
  }

  if (!handle && typeof meta.vanityChannelUrl === 'string') {
    const vanityMatch = meta.vanityChannelUrl.match(/\/(@[a-zA-Z0-9._-]{2,60})/);
    if (vanityMatch) handle = vanityMatch[1];
  }

  const tabs = data?.contents?.twoColumnBrowseResultsRenderer?.tabs || [];
  const selectedTab =
    tabs.find((t: any) => t.tabRenderer?.selected) ||
    tabs.find((t: any) => t.tabRenderer?.content?.richGridRenderer);
  const gridItems =
    selectedTab?.tabRenderer?.content?.richGridRenderer?.contents || [];

  let videos = extractLockupVideos(gridItems, {
    title,
    id: channelId || undefined,
    avatar: avatar || undefined,
  });

  if (videos.length === 0) {
    videos = extractVideosFromInitialData(selectedTab || data);
  }

  const youtubeUrl = channelId
    ? `https://www.youtube.com/channel/${encodeURIComponent(channelId)}`
    : handle
      ? `https://www.youtube.com/${encodeURIComponent(handle)}`
      : 'https://www.youtube.com';

  return {
    id: channelId || handle || identifier,
    handle,
    title,
    description,
    avatar,
    banner,
    subscriberCount,
    videoCount,
    youtubeUrl,
    videos: videos.slice(0, 24),
  };
}

async function fetchWithOptionalApiKey(apiUrl: string) {
  const apiKey = process.env.YOUTUBE_API_KEY;
  if (!apiKey) return null;

  try {
    const separator = apiUrl.includes('?') ? '&' : '?';
    const res = await fetch(`${apiUrl}${separator}key=${encodeURIComponent(apiKey)}`);
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/youtube/popular', async (_req, res) => {
    try {
      const apiData = await fetchWithOptionalApiKey(
        `${YOUTUBE_API_BASE}/videos?part=snippet,statistics&chart=mostPopular&maxResults=24&regionCode=KR`
      );
      if (apiData?.items?.length) {
        return res.json({ items: apiData.items });
      }

      const [trending, music] = await Promise.all([
        scrapeYouTubeSearch('한국 인기 동영상'),
        scrapeYouTubeSearch('인기 급상승 음악 예능'),
      ]);

      const merged: NormalizedVideo[] = [];
      const seen = new Set<string>();
      for (const item of [...trending, ...music]) {
        const vid = typeof item.id === 'string' ? item.id : item.id.videoId;
        if (!seen.has(vid)) {
          seen.add(vid);
          merged.push(item);
        }
        if (merged.length >= 24) break;
      }

      return res.json({ items: merged });
    } catch (error) {
      console.error('Error in /api/youtube/popular:', error);
      return res.status(500).json({ error: '인기 동영상을 불러오지 못했습니다.' });
    }
  });

  app.get('/api/youtube/search', async (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (!q) {
      return res.json({ items: [] });
    }

    try {
      const apiData = await fetchWithOptionalApiKey(
        `${YOUTUBE_API_BASE}/search?part=snippet&maxResults=24&q=${encodeURIComponent(
          q
        )}&type=video`
      );
      if (apiData?.items) {
        return res.json({ items: apiData.items });
      }

      const items = await scrapeYouTubeSearch(q);
      return res.json({ items: items.slice(0, 24) });
    } catch (error) {
      console.error('Error in /api/youtube/search:', error);
      return res.status(500).json({ error: '검색 결과를 불러오지 못했습니다.' });
    }
  });

  app.get('/api/youtube/video/:id', async (req, res) => {
    const { id } = req.params;
    if (!VIDEO_ID_REGEX.test(id)) {
      return res.status(400).json({ error: '유효하지 않은 동영상 ID입니다.' });
    }

    try {
      const [apiData, scraped] = await Promise.all([
        fetchWithOptionalApiKey(
          `${YOUTUBE_API_BASE}/videos?part=snippet,statistics&id=${encodeURIComponent(id)}`
        ),
        scrapeYouTubeVideoDetails(id),
      ]);

      if (apiData?.items?.[0]) {
        const apiItem = apiData.items[0];
        if (scraped) {
          apiItem.snippet = {
            ...apiItem.snippet,
            channelAvatar: scraped.snippet.channelAvatar,
            channelSubscriberCount: scraped.snippet.channelSubscriberCount,
            channelHandle: scraped.snippet.channelHandle,
          };
          apiItem.relatedVideos = scraped.relatedVideos || [];
        }
        return res.json({ item: apiItem });
      }

      if (!scraped) {
        return res.status(404).json({ error: '동영상을 찾을 수 없습니다.' });
      }
      return res.json({ item: scraped });
    } catch (error) {
      console.error('Error in /api/youtube/video/:id:', error);
      return res.status(500).json({ error: '동영상 정보를 불러오지 못했습니다.' });
    }
  });

  app.get('/api/youtube/channel/:id', async (req, res) => {
    const rawId = decodeURIComponent(req.params.id || '').trim();
    if (!CHANNEL_ID_REGEX.test(rawId) && !CHANNEL_HANDLE_REGEX.test(rawId)) {
      return res.status(400).json({ error: '유효하지 않은 채널 정보입니다.' });
    }

    try {
      const channel = await scrapeYouTubeChannel(rawId);
      if (!channel) {
        return res.status(404).json({ error: '채널 정보를 찾을 수 없습니다.' });
      }
      return res.json({ channel });
    } catch (error) {
      console.error('Error in /api/youtube/channel/:id:', error);
      return res.status(500).json({ error: '채널 정보를 불러오지 못했습니다.' });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
