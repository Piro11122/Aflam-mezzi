
/* ========================================
   MEZZI CINEMA
   TMDB + WATCHMODE + FREE MOVIES
======================================== */

// ضع المفاتيح الجديدة هنا للاختبار المحلي فقط.
// لا تنشرها في GitHub Pages.
const TMDB_TOKEN = "eyJhbGciOiJIUzI1NiJ9.eyJhdWQiOiJiMWQ0N2ZmZWQ2ZWQyYmVmNWZiZTFhNWU4OTkzMDBjZCIsIm5iZiI6MTc5NzQzNDk4NS40Miwic3ViIjoiNmIyMmFlNjlkMjU4YjgzOGUzZWJlNGZmIiwic2NvcGVzIjpbImFwaV9yZWFkIl0sInZlcnNpb24iOjF9.3SwbXbYt9OJvwfsHwDjPLKXFGPhMC_cmRUvK9swM0g8";
const WATCHMODE_API_KEY = "wm_4l83peAQrc2rJ-EcqaB7L0pXSgOnyiuVDRM1QPkSXag";

const TMDB_API = "https://api.themoviedb.org/3";
const WATCHMODE_API = "https://api.watchmode.com/v1";
const IMAGE = "https://image.tmdb.org/t/p/w500";

// الدولة المختارة في Watchmode
const REGION = "US";

// ========================================
// GLOBAL VARIABLES
// ========================================

let movies = [];
let page = 1;
let totalPages = 1;
let currentFilter = "all";
let currentSearch = "";
let language = "ar";
let loading = false;
let requestId = 0;
let activeMovieId = null;

const sourceCache = new Map();

const grid = document.getElementById("moviesGrid");
const statusMessage = document.getElementById("statusMessage");
const modal = document.getElementById("movieModal");
const loadMoreBtn = document.getElementById("loadMoreBtn");
const searchInput = document.getElementById("searchInput");
const searchBtn = document.getElementById("searchBtn");
const languageBtn = document.getElementById("languageBtn");
const providerList = document.getElementById("providerList");

// ========================================
// FREE MOVIES
// ========================================

// هذه أفلام مفتوحة من مشاريع Blender.
// روابط المشاريع ليست بالضرورة روابط تشغيل مباشرة.
// تحقق من الترخيص والرابط الفعلي قبل النشر.

const FREE_MOVIES = [
  {
    title: "Big Buck Bunny",
    year: "2008",
    poster: "https://peach.blender.org/wp-content/uploads/title_anouncement.jpg",
    descriptionAr: "فيلم رسوم متحركة من مشروع Blender المفتوح.",
    descriptionEn: "An animated open film from the Blender project.",
    watchUrl: "https://peach.blender.org/"
  },
  {
    title: "Sintel",
    year: "2010",
    poster: "https://durian.blender.org/wp-content/uploads/2010/05/sintel_poster.jpg",
    descriptionAr: "فيلم رسوم متحركة خيالي من مشروع Blender.",
    descriptionEn: "An animated fantasy film from the Blender project.",
    watchUrl: "https://durian.blender.org/"
  }
];

function renderFreeMovies() {
  const freeGrid = document.getElementById("freeMoviesGrid");

  if (!freeGrid) return;

  freeGrid.innerHTML = "";

  FREE_MOVIES.forEach(movie => {
    const card = document.createElement("article");
    card.className = "movie-card free-movie-card";

    const image = document.createElement("img");
    image.src = movie.poster;
    image.alt = movie.title;
    image.loading = "lazy";

    image.onerror = () => {
      image.style.display = "none";
    };

    const info = document.createElement("div");
    info.className = "movie-info";

    const heading = document.createElement("h3");
    heading.textContent = movie.title;

    const year = document.createElement("p");
    year.textContent = movie.year;

    const description = document.createElement("p");
    description.textContent = language === "ar"
      ? movie.descriptionAr
      : movie.descriptionEn;

    const badge = document.createElement("span");
    badge.className = "free-label";
    badge.textContent = t("مجاني", "FREE");

    const link = document.createElement("a");
    link.className = "gold-btn";
    link.href = movie.watchUrl;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = t("زيارة مصدر الفيلم", "Visit Film Source");

    info.append(heading, year, description, badge, link);
    card.append(image, info);
    freeGrid.appendChild(card);
  });
}

// ========================================
// LANGUAGE
// ========================================

function t(ar, en) {
  return language === "ar" ? ar : en;
}

function changeLanguage() {
  language = language === "ar" ? "en" : "ar";

  document.documentElement.lang = language;
  document.documentElement.dir =
    language === "ar" ? "rtl" : "ltr";

  languageBtn.textContent =
    language === "ar" ? "EN" : "AR";

  document.querySelectorAll("[data-ar][data-en]")
    .forEach(element => {
      element.textContent =
        language === "ar"
          ? element.dataset.ar
          : element.dataset.en;
    });

  searchInput.placeholder = t(
    "ابحث عن فيلم...",
    "Search for a movie..."
  );

  renderMovies();
  renderFreeMovies();

  if (activeMovieId !== null) {
    const movie = movies.find(m => m.id === activeMovieId);
    if (movie) updateModalLanguage(movie);
  }
}

// ========================================
// TMDB REQUEST
// ========================================

async function tmdb(path) {
  if (
    !TMDB_TOKEN ||
    TMDB_TOKEN.includes("PUT_YOUR")
  ) {
    throw new Error("TMDB_TOKEN_MISSING");
  }

  const separator = path.includes("?") ? "&" : "?";
  const localizedPath =
    path + separator +
    "language=" + (language === "ar" ? "ar-SA" : "en-US");

  const response = await fetch(TMDB_API + localizedPath, {
    headers: {
      Authorization: `Bearer ${TMDB_TOKEN}`,
      accept: "application/json"
    }
  });

  if (!response.ok) {
    throw new Error("TMDB_ERROR_" + response.status);
  }

  return response.json();
}

// ========================================
// WATCHMODE REQUEST
// ========================================

async function watchmode(path) {
  if (
    !WATCHMODE_API_KEY ||
    WATCHMODE_API_KEY.includes("PUT_YOUR")
  ) {
    throw new Error("WATCHMODE_KEY_MISSING");
  }

  const response = await fetch(WATCHMODE_API + path, {
    headers: {
      "X-API-Key": WATCHMODE_API_KEY,
      accept: "application/json"
    }
  });

  if (!response.ok) {
    throw new Error("WATCHMODE_ERROR_" + response.status);
  }

  return response.json();
}

// ========================================
// WATCHMODE SOURCES
// ========================================

async function getMovieProviders(movieId) {
  if (sourceCache.has(movieId)) {
    return sourceCache.get(movieId);
  }

  const data = await watchmode(
    `/title/movie-${movieId}/sources/?regions=${REGION}`
  );

  if (!Array.isArray(data)) {
    throw new Error("WATCHMODE_INVALID_RESPONSE");
  }

  sourceCache.set(movieId, data);
  return data;
}

// ========================================
// AVAILABILITY
// ========================================

function availabilityStatus(sources) {
  if (!Array.isArray(sources) || sources.length === 0) {
    return "unknown";
  }

  if (sources.some(source => source.type === "free")) {
    return "free";
  }

  if (sources.some(source =>
    ["sub", "rent", "buy"].includes(source.type)
  )) {
    return "paid";
  }

  return "unknown";
}

function statusLabel(status) {
  if (status === "free") return t("مجاني", "FREE");
  if (status === "paid") return t("مدفوع", "PAID");
  return t("غير محدد", "UNKNOWN");
}

function statusClass(status) {
  if (status === "free") return "status-free";
  if (status === "paid") return "status-paid";
  return "status-unknown";
}

// ========================================
// LOAD MOVIES
// ========================================

async function loadMovies(reset = false) {
  if (loading) return;

  loading = true;
  const thisRequest = ++requestId;

  loadMoreBtn.style.display = "none";

  if (reset) {
    page = 1;
    movies = [];
    grid.innerHTML = "";
    statusMessage.style.display = "block";
    statusMessage.textContent = t(
      "جاري تحميل الأفلام...",
      "Loading movies..."
    );
  }

  try {
    let endpoint;

    if (currentSearch.trim()) {
      endpoint =
        `/search/movie?query=${encodeURIComponent(currentSearch)}` +
        `&page=${page}&include_adult=false`;
    } else {
      endpoint =
        `/discover/movie?sort_by=popularity.desc` +
        `&page=${page}&include_adult=false`;
    }

    const data = await tmdb(endpoint);

    if (thisRequest !== requestId) return;

    totalPages = Math.min(data.total_pages || 1, 500);

    const results = data.results || [];

    const newMovies = results.filter(movie =>
      !movies.some(old => old.id === movie.id)
    );

    // جلب المصادر بعدد محدود من الطلبات المتزامنة
    const checkedMovies = [];

    for (let i = 0; i < newMovies.length; i += 4) {
      const batch = newMovies.slice(i, i + 4);

      const batchResults = await Promise.all(
        batch.map(async movie => {
          try {
            const sources = await getMovieProviders(movie.id);

            return {
              ...movie,
              sources,
              availability: availabilityStatus(sources),
              sourceError: false
            };
          } catch (error) {
            console.error(
              "Watchmode error for movie:",
              movie.id,
              error
            );

            return {
              ...movie,
              sources: [],
              availability: "unknown",
              sourceError: true,
              sourceErrorMessage: error.message
            };
          }
        })
      );

      checkedMovies.push(...batchResults);

      if (thisRequest !== requestId) return;
    }

    if (thisRequest !== requestId) return;

    movies = [...movies, ...checkedMovies];

    renderMovies();

    const list = filteredMovies();

    if (list.length === 0) {
      statusMessage.style.display = "block";
      statusMessage.textContent = t(
        "لا توجد أفلام في هذه الفئة.",
        "No movies found in this category."
      );
    } else {
      statusMessage.style.display = "none";
    }

    const hasSourceErrors = checkedMovies.some(
      movie => movie.sourceError
    );

    if (hasSourceErrors) {
      console.warn(
        "Some Watchmode requests failed. Check browser console."
      );
    }

    loadMoreBtn.style.display =
      page < totalPages ? "block" : "none";

    page++;

  } catch (error) {
    console.error(error);

    statusMessage.style.display = "block";

    if (error.message === "TMDB_TOKEN_MISSING") {
      statusMessage.textContent = t(
        "أضف TMDB Token الجديد في script.js.",
        "Add your TMDB token in script.js."
      );
    } else if (error.message.startsWith("TMDB_ERROR_")) {
      statusMessage.textContent =
        "TMDB: " + error.message;
    } else {
      statusMessage.textContent = t(
        "تعذر تحميل الأفلام. تحقق من الاتصال ومفتاح TMDB.",
        "Could not load movies. Check your connection and TMDB key."
      );
    }

  } finally {
    if (thisRequest === requestId) {
      loading = false;
    }
  }
}

// ========================================
// FILTERS
// ========================================

function filteredMovies() {
  return movies.filter(movie => {
    if (currentFilter === "all") return true;
    return movie.availability === currentFilter;
  });
}

// ========================================
// RENDER MOVIES
// ========================================

function renderMovies() {
  grid.innerHTML = "";

  const list = filteredMovies();
  const count = document.getElementById("resultsCount");

  if (count) {
    count.textContent = t(
      `${list.length} فيلم`,
      `${list.length} movies`
    );
  }

  list.forEach(movie => {
    const card = document.createElement("article");
    card.className = "movie-card";

    const image = document.createElement("img");
    image.className = "poster";
    image.loading = "lazy";
    image.alt = movie.title || "Movie poster";

    if (movie.poster_path) {
      image.src = IMAGE + movie.poster_path;
    } else {
      image.style.display = "none";
    }

    image.onerror = () => {
      image.style.display = "none";
    };

    const info = document.createElement("div");
    info.className = "movie-card-info";

    const heading = document.createElement("h3");
    heading.textContent =
      movie.title || movie.original_title || "";

    const year = document.createElement("div");
    year.className = "movie-year";
    year.textContent = movie.release_date
      ? movie.release_date.slice(0, 4)
      : "";

    const rating = document.createElement("div");
    rating.className = "movie-rating";
    rating.textContent =
      "★ " +
      (movie.vote_average
        ? Number(movie.vote_average).toFixed(1)
        : "N/A");

    const tag = document.createElement("span");
    tag.className =
      "status-tag " + statusClass(movie.availability);
    tag.textContent = statusLabel(movie.availability);

    const button = document.createElement("button");
    button.className = "watch-btn";
    button.textContent = t(
      "التفاصيل والمشاهدة",
      "Details & Watch"
    );

    button.addEventListener("click", () => {
      openMovie(movie.id);
    });

    info.append(heading, year, rating, tag, button);
    card.append(image, info);
    grid.appendChild(card);
  });
}

// ========================================
// MOVIE DETAILS
// ========================================

function updateModalLanguage(movie) {
  document.getElementById("modalTitle").textContent =
    language === "ar"
      ? movie.title || movie.original_title || ""
      : movie.original_title || movie.title || "";

  document.getElementById("modalOverview").textContent =
    movie.overview || t(
      "لا توجد معلومات إضافية.",
      "No description available."
    );
}

async function openMovie(id) {
  const movie = movies.find(item => item.id === id);
  if (!movie) return;

  activeMovieId = id;

  modal.classList.add("show");
  modal.setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";

  updateModalLanguage(movie);

  document.getElementById("modalYear").textContent =
    movie.release_date
      ? movie.release_date.slice(0, 4)
      : "";

  document.getElementById("modalRating").textContent =
    "★ " +
    (movie.vote_average
      ? Number(movie.vote_average).toFixed(1)
      : "N/A") +
    " / 10";

  const poster = document.getElementById("modalPoster");
  poster.src = movie.poster_path
    ? IMAGE + movie.poster_path
    : "";

  document.getElementById("tmdbLink").href =
    `https://www.themoviedb.org/movie/${id}`;

  providerList.textContent = t(
    "جاري البحث عن منصات المشاهدة...",
    "Checking viewing providers..."
  );

  try {
    const sources = await getMovieProviders(id);

    if (activeMovieId !== id) return;

    movie.sources = sources;
    movie.availability = availabilityStatus(sources);

    showProviders(sources);

  } catch (error) {
    console.error("Provider details error:", error);

    if (activeMovieId !== id) return;

    providerList.textContent = t(
      "تعذر الاتصال بـ Watchmode: " + error.message,
      "Watchmode connection failed: " + error.message
    );
  }
}

// ========================================
// DISPLAY PROVIDERS
// ========================================

function showProviders(sources) {
  providerList.innerHTML = "";

  if (!Array.isArray(sources) || sources.length === 0) {
    providerList.textContent = t(
      "لا توجد منصات مشاهدة مسجلة لهذا الفيلم في الولايات المتحدة.",
      "No viewing providers are listed for this movie in the USA."
    );
    return;
  }

  const labels = {
    free: t("مجاني", "Free"),
    sub: t("اشتراك", "Subscription"),
    rent: t("إيجار", "Rent"),
    buy: t("شراء", "Buy"),
    tve: t("تلفزيون", "TV")
  };

  sources.forEach(source => {
    const row = document.createElement("div");
    row.className = "provider-item";

    const details = document.createElement("div");

    const name = document.createElement("strong");
    name.textContent = source.name || "Streaming provider";

    const type = document.createElement("div");
    type.className = "provider-type";
    type.textContent =
      labels[source.type] || t("غير محدد", "Unknown");

    details.append(name, type);

    if (
      source.price &&
      ["rent", "buy"].includes(source.type)
    ) {
      const price = document.createElement("div");
      price.className = "provider-type";
      price.textContent = source.price;
      details.appendChild(price);
    }

    row.appendChild(details);

    const providerURL =
      source.web_url || source.url || source.link || "";

    if (/^https:\/\//i.test(providerURL)) {
      const link = document.createElement("a");
      link.href = providerURL;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = t("زيارة المنصة", "Visit platform");
      row.appendChild(link);
    }

    providerList.appendChild(row);
  });
}

// ========================================
// SEARCH
// ========================================

function searchMovies() {
  currentSearch = searchInput.value.trim();
  currentFilter = "all";

  document.querySelectorAll(".filter").forEach(button => {
    button.classList.toggle(
      "active",
      button.dataset.filter === "all"
    );
  });

  loadMovies(true);
}

searchBtn.addEventListener("click", searchMovies);

searchInput.addEventListener("keydown", event => {
  if (event.key === "Enter") searchMovies();
});

// ========================================
// FILTER BUTTONS
// ========================================

document.querySelectorAll(".filter").forEach(button => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".filter").forEach(item => {
      item.classList.remove("active");
    });

    button.classList.add("active");
    currentFilter = button.dataset.filter;

    renderMovies();

    const empty = filteredMovies().length === 0;

    statusMessage.style.display = empty ? "block" : "none";

    if (empty) {
      statusMessage.textContent = t(
        "لا توجد أفلام في هذه الفئة.",
        "No movies in this category."
      );
    }
  });
});

// ========================================
// LOAD MORE
// ========================================

loadMoreBtn.addEventListener("click", () => {
  loadMovies(false);
});

// ========================================
// CLOSE MODAL
// ========================================

function closeModal() {
  modal.classList.remove("show");
  modal.setAttribute("aria-hidden", "true");
  document.body.style.overflow = "";
  activeMovieId = null;
}

document.getElementById("closeModal")
  .addEventListener("click", closeModal);

modal.addEventListener("click", event => {
  if (event.target === modal) closeModal();
});

document.addEventListener("keydown", event => {
  if (event.key === "Escape") closeModal();
});

// ========================================
// LANGUAGE BUTTON
// ========================================

languageBtn.addEventListener("click", changeLanguage);

// ========================================
// START WEBSITE
// ========================================

document.getElementById("year").textContent =
  new Date().getFullYear();

searchInput.placeholder = t(
  "ابحث عن فيلم...",
  "Search for a movie..."
);

renderFreeMovies();
loadMovies(true);
