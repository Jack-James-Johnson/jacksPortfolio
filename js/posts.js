/*
 * Builds the posts page, and the latest-post teaser on the landing page, from posts/.
 * Each folder listed in posts/index.json has a post.md (metadata between --- lines, then the body)
 * and its images. See README.md for the format.
 */
(function () {
  "use strict";

  const LINKEDIN = "https://www.linkedin.com/in/jack-james-johnson/";
  const PREVIEW = 3; // a long post shows this many paragraphs until "Read more"

  const list = document.getElementById("posts");          // posts page
  const latest = document.getElementById("latest-post");  // landing page
  if (!list && !latest) return;

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function parse(source, folder) {
    const match = source.replace(/\r\n/g, "\n").match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
    if (!match) throw new Error(folder + "/post.md has no metadata block");
    const post = { id: folder, images: [], body: match[2].trim() };
    for (const line of match[1].split("\n")) {
      const colon = line.indexOf(":");
      if (colon < 0) continue;
      const key = line.slice(0, colon).trim();
      const value = line.slice(colon + 1).trim();
      if (key === "image") {
        // image: 1.jpg 1280x853 | what the picture shows   (the size is optional)
        const [spec, ...alt] = value.split("|");
        const [file, size] = spec.trim().split(/\s+/);
        const dims = /^(\d+)x(\d+)$/.exec(size || "");
        post.images.push({
          src: "posts/" + folder + "/" + file,
          alt: alt.join("|").trim(),
          width: dims ? Number(dims[1]) : 0,
          height: dims ? Number(dims[2]) : 0
        });
      } else {
        post[key] = value;
      }
    }
    return post;
  }

  function dateElement(date) {
    const time = el("time", "", new Intl.DateTimeFormat("en-GB",
      { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(date + "T00:00:00Z")));
    time.dateTime = date;
    return time;
  }

  // plain text only: blank lines split paragraphs, web addresses become links
  function paragraphs(text) {
    return text.split(/\n{2,}/).map(block => {
      const p = el("p");
      block.split(/(https?:\/\/[^\s]+)/).forEach((part, i) => {
        if (i % 2 === 0) { p.append(part); return; }
        const a = el("a", "", part.replace(/^https?:\/\//, ""));
        a.href = part;
        p.append(a);
      });
      return p;
    });
  }

  function photo(image, className, eager) {
    const wrap = el("span", className + " reveal");
    const img = el("img");
    img.alt = image.alt;
    img.decoding = "async";
    img.loading = eager ? "eager" : "lazy";
    // the size from post.md reserves the space, so nothing jumps when the picture arrives
    if (image.width && image.height) {
      img.width = image.width;
      img.height = image.height;
      wrap.style.setProperty("--ratio", image.width / image.height);
    } else {
      img.addEventListener("load", () => wrap.style.setProperty("--ratio", img.naturalWidth / img.naturalHeight));
    }
    img.src = image.src;
    wrap.append(img);
    return wrap;
  }

  function setHash(id) {
    history.replaceState(null, "", location.pathname + location.search + (id ? "#" + id : ""));
  }

  function renderPost(post, index) {
    const article = el("article", "post");
    article.id = post.id;
    article.setAttribute("aria-labelledby", post.id + "-title");

    const text = el("div", "post__text");
    const title = el("h2", "", post.title);
    title.id = post.id + "-title";
    const meta = el("p", "post__meta");
    meta.append(dateElement(post.date));

    const body = el("div", "post__body");
    body.id = post.id + "-body";
    const ps = paragraphs(post.body);
    body.append(...ps);
    text.append(title, meta, body);

    // long posts open in place; the address then points at the open post
    if (ps.length > PREVIEW + 1) {
      const rest = ps.slice(PREVIEW);
      const button = el("button", "pill read-more");
      button.type = "button";
      button.setAttribute("aria-controls", body.id);
      const set = (open, animate) => {
        rest.forEach(p => {
          p.hidden = !open;
          p.classList.toggle("is-revealed", open && animate);
        });
        button.setAttribute("aria-expanded", String(open));
        button.textContent = open ? "Show less" : "Read more";
      };
      button.addEventListener("click", () => {
        const open = button.getAttribute("aria-expanded") !== "true";
        set(open, true);
        if (open) setHash(post.id);
        else {
          if (location.hash === "#" + post.id) setHash("");
          button.scrollIntoView({ block: "nearest" });
        }
      });
      article.expand = () => set(true, false);
      set(false, false);
      text.append(button);
    }

    const link = el("a", "", "View on LinkedIn");
    link.href = post.link;
    link.setAttribute("aria-label", "View “" + post.title + "” on LinkedIn");
    const links = el("p", "links");
    links.append(link);
    text.append(links);
    article.append(text);

    if (post.images.length) {
      const art = el("div", "post__art");
      post.images.forEach((image, i) => art.append(photo(image, "post__photo", index === 0 && i === 0)));
      article.append(art);
    }
    return article;
  }

  function renderLatest(post) {
    const article = el("article", "latest");
    if (post.images.length) article.append(photo(post.images[0], "latest__photo", false));
    const title = el("h3");
    const a = el("a", "", post.title);
    a.href = "posts.html#" + post.id;
    title.append(a);
    const meta = el("p", "latest__meta");
    meta.append(dateElement(post.date));
    // a few lines of the opening, cut short by CSS
    const excerpt = el("p", "latest__excerpt", post.body.split(/\n{2,}/).slice(0, 3).join(" ").replace(/\s+/g, " "));
    article.append(title, meta, excerpt);
    return article;
  }

  async function get(url) {
    const response = await fetch(url);
    if (!response.ok) throw new Error(url + ": " + response.status);
    return response;
  }

  async function load() {
    const folders = await (await get("posts/index.json")).json();
    // one broken post shouldn't hide the others
    const results = await Promise.allSettled(folders.map(async folder =>
      parse(await (await get("posts/" + folder + "/post.md")).text(), folder)));
    results.filter(r => r.status === "rejected").forEach(r => console.error(r.reason));
    const posts = results.filter(r => r.status === "fulfilled").map(r => r.value);
    if (!posts.length) throw new Error("No posts could be loaded");
    posts.sort((a, b) => b.date.localeCompare(a.date));
    return posts;
  }

  function failed(container, text) {
    const p = el("p", "posts__message", text);
    const a = el("a", "", "LinkedIn");
    a.href = LINKEDIN;
    p.append(a, ".");
    container.replaceChildren(p);
    container.removeAttribute("aria-busy");
  }

  load().then(posts => {
    if (latest) {
      latest.replaceChildren(renderLatest(posts[0]));
      latest.removeAttribute("aria-busy");
    }
    if (list) {
      list.replaceChildren(...posts.map(renderPost));
      list.removeAttribute("aria-busy");
      // posts arrive after the page loads, so follow a #post link by hand
      const id = decodeURIComponent(location.hash.slice(1));
      const target = id && document.getElementById(id);
      if (target) {
        if (target.expand) target.expand();
        target.scrollIntoView();
      }
    }
  }).catch(error => {
    console.error(error);
    if (latest) failed(latest, "The latest post didn’t load. You can read it on ");
    if (list) failed(list, "The posts didn’t load. You can read them on ");
  });
})();
