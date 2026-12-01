/** App-only X API v2 reads for the X pulse. Pay-per-use: every post
 * and user returned is billed, so searches return posts only and profiles
 * are looked up just for the people the page shows. */

export type XUser = {
  id: string;
  username: string;
  name: string;
  description?: string;
  location?: string;
  url?: string;
  profile_image_url?: string;
  verified?: boolean;
  verified_type?: string;
  public_metrics?: { followers_count?: number };
  entities?: { url?: { urls?: { expanded_url?: string; url?: string }[] } };
};

export type XPost = {
  id: string;
  text: string;
  author_id?: string;
  created_at?: string;
  lang?: string;
  public_metrics?: {
    like_count?: number;
    retweet_count?: number;
    reply_count?: number;
    quote_count?: number;
    impression_count?: number;
  };
};

export type XNewsStory = {
  id: string;
  name?: string;
  summary?: string;
  hook?: string;
  category?: string;
  keywords?: unknown;
  cluster_posts_results?: { post_id: string }[];
  updated_at?: string;
};

export class XApiError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const POST_FIELDS = "author_id,created_at,lang,public_metrics";
const USER_FIELDS =
  "description,entities,location,name,profile_image_url,public_metrics,url,username,verified,verified_type";
const NEWS_FIELDS =
  "id,name,summary,hook,category,keywords,cluster_posts_results,updated_at";

/** Reads used for the cost estimate: X bills per resource returned. */
export type XUsage = { posts: number; users: number; stories: number };

export function xClient(options: {
  bearerToken: string;
  fetch?: typeof fetch;
  timeoutMs?: number;
}) {
  const transport = options.fetch ?? globalThis.fetch;
  const usage: XUsage = { posts: 0, users: 0, stories: 0 };
  // X renamed tweet.fields to post.fields; accept whichever this app's API
  // version understands.
  let postFieldsParam: "tweet.fields" | "post.fields" = "tweet.fields";

  async function get<T>(path: string, params: Record<string, string>) {
    const attempt = async () => {
      const url = new URL(`https://api.x.com${path}`);
      for (const [key, value] of Object.entries(params))
        url.searchParams.set(
          key === "post.fields" ? postFieldsParam : key,
          value,
        );
      const response = await transport(url, {
        headers: { Authorization: `Bearer ${options.bearerToken.trim()}` },
        signal: AbortSignal.timeout(options.timeoutMs ?? 20_000),
        cache: "no-store",
      });
      const body = (await response.json().catch(() => null)) as
        | (T & {
            title?: string;
            detail?: string;
            errors?: { message?: string }[];
          })
        | null;
      return { response, body };
    };
    let { response, body } = await attempt();
    const detail = [body?.detail, body?.errors?.[0]?.message, body?.title]
      .filter(Boolean)
      .join(" ");
    if (
      response.status === 400 &&
      "post.fields" in params &&
      new RegExp(postFieldsParam.replace(".", "\\.")).test(detail)
    ) {
      postFieldsParam =
        postFieldsParam === "tweet.fields" ? "post.fields" : "tweet.fields";
      ({ response, body } = await attempt());
    }
    if (!response.ok)
      throw new XApiError(response.status, xMessage(response.status, body));
    return body as T;
  }

  function collect(body: { data?: XPost[] } | null) {
    const posts = body?.data ?? [];
    usage.posts += posts.length;
    return { posts };
  }

  return {
    usage,
    /** X News: stories X has already clustered from posts. */
    async searchNews(query: string, maxResults: number, maxAgeHours: number) {
      const body = await get<{ data?: XNewsStory[] }>("/2/news/search", {
        query,
        max_results: String(Math.min(100, Math.max(1, maxResults))),
        max_age_hours: String(Math.min(720, Math.max(1, maxAgeHours))),
        "news.fields": NEWS_FIELDS,
      });
      const stories = body?.data ?? [];
      usage.stories += stories.length;
      return stories;
    },
    /** Recent search, most relevant first, within the last 7 days. Posts
     * only: authors are ids, looked up later only if they're shown. */
    async searchPosts(
      query: string,
      window: { start: Date; end: Date },
      maxResults: number,
    ) {
      return collect(
        await get("/2/tweets/search/recent", {
          query,
          start_time: window.start.toISOString(),
          end_time: window.end.toISOString(),
          max_results: String(Math.min(100, Math.max(10, maxResults))),
          sort_order: "relevancy",
          "post.fields": POST_FIELDS,
        }),
      ).posts;
    },
    /** Posts by id, without their authors. */
    async lookupPosts(ids: string[]) {
      if (!ids.length) return [];
      return collect(
        await get("/2/tweets", {
          ids: ids.slice(0, 100).join(","),
          "post.fields": POST_FIELDS,
        }),
      ).posts;
    },
    /** Profiles by id, up to 100 in one request. */
    async lookupUsers(ids: string[]) {
      if (!ids.length) return [];
      const body = await get<{ data?: XUser[] }>("/2/users", {
        ids: ids.slice(0, 100).join(","),
        "user.fields": USER_FIELDS,
      });
      const users = body?.data ?? [];
      usage.users += users.length;
      return users;
    },
  };
}

export type XClient = ReturnType<typeof xClient>;

function xMessage(
  status: number,
  body: {
    detail?: string;
    title?: string;
    errors?: { message?: string }[];
  } | null,
) {
  const detail = body?.detail || body?.errors?.[0]?.message || body?.title;
  if (status === 401) return "X rejected the API credentials.";
  if (status === 402) return "The X developer account is out of API credits.";
  if (status === 403)
    return `X refused this request${detail ? `: ${detail}` : "."}`;
  if (status === 429)
    return "X rate limit reached. Try again in a few minutes.";
  return `X API error ${status}${detail ? `: ${detail}` : ""}`;
}
