(() => {
  const mapContainer = document.getElementById("map");
  if (!mapContainer) return;

  const coords =
    listing &&
    listing.geometry &&
    Array.isArray(listing.geometry.coordinates) &&
    listing.geometry.coordinates.length === 2
      ? listing.geometry.coordinates
      : null;

  function formatCoords(lng, lat) {
    const latDir = lat >= 0 ? "N" : "S";
    const lngDir = lng >= 0 ? "E" : "W";
    return `${Math.abs(lat).toFixed(4)}° ${latDir}, ${Math.abs(lng).toFixed(4)}° ${lngDir}`;
  }

  function renderGoogleEmbedFallback(lng, lat) {
    const query =
      Number.isFinite(lat) && Number.isFinite(lng)
        ? `${lat},${lng}`
        : encodeURIComponent(
            [listing && listing.location, listing && listing.country]
              .filter(Boolean)
              .join(", ")
          );

    if (!query) {
      renderOfflineFallback();
      return;
    }

    mapContainer.innerHTML = "";
    const iframe = document.createElement("iframe");
    iframe.title = `Map of ${listing && listing.title ? listing.title : "listing"}`;
    iframe.src = `https://maps.google.com/maps?q=${query}&z=11&output=embed`;
    iframe.style.width = "100%";
    iframe.style.height = "100%";
    iframe.style.border = "0";
    iframe.loading = "lazy";
    iframe.referrerPolicy = "no-referrer-when-downgrade";
    iframe.allowFullscreen = true;
    mapContainer.appendChild(iframe);
  }

  function renderOfflineFallback() {
    mapContainer.innerHTML = "";
    const wrap = document.createElement("div");
    wrap.className = "wl-map-fallback";

    const icon = document.createElement("i");
    icon.className = "fa-solid fa-map-location-dot fa-2x mb-2";
    wrap.appendChild(icon);

    const heading = document.createElement("h6");
    heading.className = "fw-semibold text-dark mb-1";
    heading.textContent =
      listing && listing.location
        ? `${listing.location}${listing.country ? ", " + listing.country : ""}`
        : "Location Map";
    wrap.appendChild(heading);

    const desc = document.createElement("p");
    desc.className = "small mb-2";
    desc.textContent = "Exact location will be provided after booking.";
    wrap.appendChild(desc);

    if (coords) {
      const [lng, lat] = coords;
      const badge = document.createElement("span");
      badge.className = "badge text-bg-light border";
      badge.textContent = formatCoords(lng, lat);
      wrap.appendChild(badge);
    }

    mapContainer.appendChild(wrap);
  }

  if (!coords) {
    renderGoogleEmbedFallback(null, null);
    return;
  }

  const [lng, lat] = coords;

  if (typeof L === "undefined") {
    renderGoogleEmbedFallback(lng, lat);
    return;
  }

  try {
    const map = L.map("map", {
      scrollWheelZoom: false,
      zoomControl: true,
    }).setView([lat, lng], 11);

    let tileErrors = 0;
    const tileLayer = L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 18,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>',
    });

    tileLayer.on("tileerror", () => {
      tileErrors += 1;
      if (tileErrors >= 4) {
        map.remove();
        renderGoogleEmbedFallback(lng, lat);
      }
    });

    tileLayer.addTo(map);

    const pinIcon = L.divIcon({
      className: "wl-map-pin-wrapper",
      html: '<div class="wl-map-pin"><i class="fa-solid fa-house"></i></div>',
      iconSize: [42, 42],
      iconAnchor: [21, 21],
      popupAnchor: [0, -22],
    });

    const popupContent = document.createElement("div");
    popupContent.className = "p-1";
    const titleEl = document.createElement("div");
    titleEl.className = "fw-semibold mb-1";
    titleEl.textContent = listing.title || "WanderLust Stay";
    const locEl = document.createElement("div");
    locEl.className = "small text-muted";
    locEl.textContent = [listing.location, listing.country].filter(Boolean).join(", ");
    const noteEl = document.createElement("div");
    noteEl.className = "small text-muted mt-1";
    noteEl.textContent = "Exact address provided after booking";
    popupContent.appendChild(titleEl);
    if (locEl.textContent) popupContent.appendChild(locEl);
    popupContent.appendChild(noteEl);

    L.marker([lat, lng], { icon: pinIcon })
      .addTo(map)
      .bindPopup(popupContent)
      .openPopup();

    L.circle([lat, lng], {
      color: "#ff385c",
      fillColor: "#ff385c",
      fillOpacity: 0.12,
      weight: 1,
      radius: 1800,
    }).addTo(map);
  } catch (err) {
    renderGoogleEmbedFallback(lng, lat);
  }
})();
