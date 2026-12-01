// IMPORTANT: Replace with your Supabase project URL and anon key.
// You can find these in your Supabase project's API settings.
const SUPABASE_URL = "https://gsrpmelkrkdiqjptoeoc.supabase.co";
const SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdzcnBtZWxrcmtkaXFqcHRvZW9jIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODEwMDg1NjcsImV4cCI6MjA5NjU4NDU2N30.8wSb4Fb3jGP1lQVXsm5VvFcK_RRmQhbQR6YbaxvoLCM";
// The anon key above is public by design. Real write protection comes from the
// Row Level Security policies on the Supabase tables (see supabase/security.sql).

// Escape text before placing it inside innerHTML (activity data comes from the database).
function escapeHtml(value) {
    return String(value == null ? '' : value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

// Only allow http(s) or same-site relative image URLs; anything else uses the fallback.
function safeImageUrl(value, fallback) {
    if (!value) return fallback;
    try {
        const url = new URL(String(value).trim(), window.location.href);
        return (url.protocol === 'https:' || url.protocol === 'http:') ? url.href : fallback;
    } catch (err) {
        return fallback;
    }
}

// All photos of an activity: image_urls when set (several photos), otherwise the single image_url.
function activityPhotos(activity) {
    if (Array.isArray(activity.image_urls) && activity.image_urls.length) return activity.image_urls;
    return activity.image_url ? [activity.image_url] : [];
}

(function() {
    const scriptureList = [
        '"Commit to the Lord whatever you do, and He will establish your plans." – Proverbs 16:3',
        '"The Lord is my light and my salvation—whom shall I fear?" – Psalm 27:1',
        '"Whatever you do, work at it with all your heart, as working for the Lord, not for human masters." – Colossians 3:23',
        '"Trust in the Lord with all your heart and lean not on your own understanding." – Proverbs 3:5',
        '"For God so loved the world that he gave his one and only Son." – John 3:16',
        '"I can do all things through Christ who strengthens me." – Philippians 4:13',
        '"The poor you will always have with you, therefore I command you to be openhanded." – Deuteronomy 15:11',
        '"Religion that God our Father accepts as pure and faultless is this: to look after orphans and widows." – James 1:27',
        '"Blessed are the merciful, for they will be shown mercy." – Matthew 5:7',
        '"As for God, his way is perfect." – Psalm 18:30',
        '"He has shown you, O mortal, what is good. And what does the Lord require of you?" – Micah 6:8',
        '"Do to others as you would have them do to you." – Luke 6:31',
        '"Love one another deeply, from the heart." – 1 Peter 1:22',
        '"May the Lord answer you when you are in distress." – Psalm 20:1',
        '"For the love of money is a root of all kinds of evil." – 1 Timothy 6:10',
        '"Therefore, as Gods chosen people, holy and dearly loved, clothe yourselves with compassion." – Colossians 3:12',
        '"Give, and it will be given to you." – Luke 6:38',
        '"The Lord is close to the brokenhearted." – Psalm 34:18',
        '"Let us not love with words or speech but with actions and in truth." – 1 John 3:18',
        '"But seek first his kingdom and his righteousness, and all these things will be given to you as well." – Matthew 6:33',
        '"If any of you lacks wisdom, you should ask God." – James 1:5',
        '"Therefore each of you must put off falsehood and speak truthfully." – Ephesians 4:25',
        '"Peace I leave with you; my peace I give you." – John 14:27',
        '"The greatest of these is love." – 1 Corinthians 13:13',
        '"Rejoice in the Lord always. I will say it again: Rejoice!" – Philippians 4:4',
        '"So in everything, do to others what you would have them do to you." – Matthew 7:12',
        '"Bear one anothers burdens, and so fulfill the law of Christ." – Galatians 6:2',
        '"Let all that you do be done in love." – 1 Corinthians 16:14',
        '"I have come that they may have life, and have it to the full." – John 10:10',
        '"Blessed are those who hunger and thirst for righteousness." – Matthew 5:6'
    ];

    function getDailyScripture() {
        try {
            const cacheKey = 'cdl_daily_scripture_date';
            const today = new Date().toDateString();
            const cached = sessionStorage.getItem(cacheKey);
            const cachedDate = sessionStorage.getItem(cacheKey + '_date');

            if (cached && cachedDate === today) {
                return cached;
            }

            const dayOfYear = Math.floor((new Date() - new Date(new Date().getFullYear(), 0, 0)) / 1000 / 60 / 60 / 24);
            const index = dayOfYear % scriptureList.length;
            const scripture = scriptureList[index];

            sessionStorage.setItem(cacheKey, scripture);
            sessionStorage.setItem(cacheKey + '_date', today);

            return scripture;
        } catch (err) {
            console.error('Error fetching daily scripture:', err);
            return scriptureList[0];
        }
    }

    document.addEventListener('DOMContentLoaded', function() {
        const scriptureEl = document.getElementById('daily-scripture');
        if (scriptureEl) {
            scriptureEl.textContent = getDailyScripture();
        }
    });
})();

document.addEventListener('DOMContentLoaded', function () {
    const menuButton = document.getElementById('mobile-menu-button');
    const mobileMenu = document.getElementById('mobile-menu');
    const leftButton = document.getElementById('framework-scroll-left');
    const rightButton = document.getElementById('framework-scroll-right');
    const frameworkCards = document.getElementById('framework-cards');

    const programGalleryModal = document.getElementById('program-gallery-modal');
    const programGalleryTitle = document.getElementById('program-gallery-title');
    const programGallerySubtitle = document.getElementById('program-gallery-subtitle');
    const programGalleryImages = document.getElementById('program-gallery-images');
    const programGalleryClose = document.getElementById('program-gallery-close');

    const activityDetailModal = document.getElementById('activity-detail-modal');
    const activityDetailClose = document.getElementById('activity-detail-close');
    const activityDetailTitle = document.getElementById('activity-detail-title');
    const activityDetailDate = document.getElementById('activity-detail-date');
    const activityDetailLocation = document.getElementById('activity-detail-location');
    const activityDetailImageContainer = document.getElementById('activity-detail-image-container');
    const activityDetailDescription = document.getElementById('activity-detail-description');

    const programImageMap = {
        'tabang-kapwa': {
            title: 'TABANG – KAPWA',
            subtitle: 'Works of Mercy',
            images: ['images/group.png', 'images/OIP.png', 'images/OIP-17.png']
        },
        'tabang-kabuhayan': {
            title: 'TABANG – KABUHAYAN',
            subtitle: 'Works of Development',
            images: ['images/OIP-17.png', 'images/group.png', 'images/OIP.png']
        },
        'tabang-katilingkasan': {
            title: 'TABANG – KATALINGKASAN',
            subtitle: 'Works of Justice',
            images: ['images/group.png', 'images/OIP.png', 'images/screenshot.png']
        },
        'tabang-katuwang': {
            title: 'TABANG – KATUWANG',
            subtitle: 'Volunteer Management',
            images: ['images/screenshot.png', 'images/OIP.png', 'images/OIP-17.png']
        }
    };

    function getGalleryDataFromCard(card) {
        const title = card.dataset.title || '';
        const subtitle = card.dataset.subtitle || '';
        const images = card.dataset.images ? card.dataset.images.split(';').map(src => src.trim()).filter(Boolean) : [];

        if (images.length > 0) {
            return { title: title || 'Program Images', subtitle, images };
        }

        const programKey = card.dataset.program;
        return programImageMap[programKey] || {
            title: title || 'Program Images',
            subtitle,
            images: ['images/group.png']
        };
    }

    function renderProgramGallery(card) {
        const program = getGalleryDataFromCard(card);

        if (programGalleryTitle) programGalleryTitle.textContent = program.title;
        if (programGallerySubtitle) programGallerySubtitle.textContent = program.subtitle;

        if (programGalleryImages) {
            const safeGalleryTitle = escapeHtml(program.title || 'Program');
            programGalleryImages.innerHTML = program.images.map(src => `
                <div class="rounded-3xl overflow-hidden border border-gray-200 shadow-sm bg-gray-50">
                    <img src="${escapeHtml(safeImageUrl(src, 'images/group.png'))}" alt="${safeGalleryTitle} photo" title="${safeGalleryTitle} photo" loading="lazy" class="w-full h-48 object-cover" />
                </div>
            `).join('');
        }
    }

    function openProgramGallery(card) {
        renderProgramGallery(card);
        if (programGalleryModal) {
            programGalleryModal.classList.remove('hidden');
            programGalleryModal.classList.add('flex');
        }
    }

    function closeProgramGallery() {
        if (programGalleryModal) {
            programGalleryModal.classList.add('hidden');
            programGalleryModal.classList.remove('flex');
        }
    }

    function openActivityDetailModal(activity) {
        if (!activityDetailModal) return;

        activityDetailTitle.textContent = activity.title || 'Activity Details';
        activityDetailDate.textContent = new Date(activity.date).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
        activityDetailLocation.textContent = activity.location || 'Location Unknown';
        activityDetailDescription.innerHTML = escapeHtml(activity.description || 'No description provided.').replace(/\n/g, '<br>');

        const fallbackImage = 'https://images.unsplash.com/photo-1488521787991-ed7bbaae773c?auto=format&fit=crop&w=1200&q=80';
        const activityTitle = activity.title || 'Program Activity';
        const activityLocation = activity.location || 'Unknown Location';
        const safeTitle = escapeHtml(`Caritas Libmanan Field Update: ${activityTitle} at ${activityLocation}`);
        const photos = activityPhotos(activity).map(src => escapeHtml(safeImageUrl(src, fallbackImage)));
        if (!photos.length) photos.push(escapeHtml(fallbackImage));

        if (photos.length > 1) {
            // Gallery: one large photo with arrows and a counter, plus a thumbnail of every photo below.
            activityDetailImageContainer.innerHTML = `
                <div class="relative bg-gray-900 flex items-center justify-center select-none" data-gallery-main>
                    <img data-gallery-image src="${photos[0]}" alt="${safeTitle} (photo 1 of ${photos.length})" title="${safeTitle}" class="w-full h-auto object-contain max-h-[60vh]" />
                    <button type="button" data-gallery-prev aria-label="Previous photo" class="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center rounded-full bg-black/50 hover:bg-caritasCrimson text-white transition">
                        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7"></path></svg>
                    </button>
                    <button type="button" data-gallery-next aria-label="Next photo" class="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center rounded-full bg-black/50 hover:bg-caritasCrimson text-white transition">
                        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7"></path></svg>
                    </button>
                    <span data-gallery-counter aria-live="polite" class="absolute bottom-3 right-3 bg-black/60 text-white text-xs font-semibold px-2.5 py-1 rounded-md">1 / ${photos.length}</span>
                </div>
                <div class="flex gap-2 p-2 overflow-x-auto bg-white" data-gallery-thumbs>
                    ${photos.map((src, index) => `
                        <button type="button" data-gallery-thumb="${index}" aria-label="Show photo ${index + 1} of ${photos.length}" class="shrink-0 w-20 h-16 rounded-lg overflow-hidden border-2 transition">
                            <img src="${src}" alt="" loading="lazy" class="w-full h-full object-cover" />
                        </button>`).join('')}
                </div>`;
            setupActivityGallery(photos.length, safeTitle);
        } else {
            activeGallery = null;
            activityDetailImageContainer.innerHTML = `<img src="${photos[0]}" alt="${safeTitle}" title="${safeTitle}" class="w-full h-auto object-contain max-h-[60vh]" />`;
        }

        activityDetailModal.classList.remove('hidden');
        activityDetailModal.classList.add('flex');
    }

    // The photo gallery inside the open "View Full Report" modal (null when the report has one photo).
    let activeGallery = null;

    function setupActivityGallery(count, safeTitle) {
        const container = activityDetailImageContainer;
        const image = container.querySelector('[data-gallery-image]');
        const counter = container.querySelector('[data-gallery-counter]');
        const thumbs = Array.from(container.querySelectorAll('[data-gallery-thumb]'));

        function show(index) {
            index = (index + count) % count; // wrap around at both ends
            activeGallery.index = index;
            const thumbImage = thumbs[index].querySelector('img');
            image.src = thumbImage.getAttribute('src');
            // safeTitle is already HTML-escaped; decode it for the plain-text alt attribute.
            const decoder = document.createElement('textarea');
            decoder.innerHTML = safeTitle;
            image.alt = `${decoder.value} (photo ${index + 1} of ${count})`;
            counter.textContent = `${index + 1} / ${count}`;
            thumbs.forEach((thumb, thumbIndex) => {
                const active = thumbIndex === index;
                thumb.classList.toggle('border-caritasCrimson', active);
                thumb.classList.toggle('border-transparent', !active);
                thumb.classList.toggle('opacity-60', !active);
                thumb.setAttribute('aria-current', active ? 'true' : 'false');
            });
            thumbs[index].scrollIntoView({ block: 'nearest', inline: 'nearest' });
        }

        activeGallery = { index: 0, show };
        container.querySelector('[data-gallery-prev]').addEventListener('click', () => show(activeGallery.index - 1));
        container.querySelector('[data-gallery-next]').addEventListener('click', () => show(activeGallery.index + 1));
        thumbs.forEach((thumb, index) => thumb.addEventListener('click', () => show(index)));

        // Swipe on touch screens.
        const main = container.querySelector('[data-gallery-main]');
        let touchStartX = null;
        main.addEventListener('touchstart', event => { touchStartX = event.touches[0].clientX; }, { passive: true });
        main.addEventListener('touchend', event => {
            if (touchStartX === null) return;
            const deltaX = event.changedTouches[0].clientX - touchStartX;
            touchStartX = null;
            if (Math.abs(deltaX) > 40) show(activeGallery.index + (deltaX < 0 ? 1 : -1));
        });

        show(0);
    }

    function closeActivityDetailModal() {
        if (activityDetailModal) {
            activityDetailModal.classList.add('hidden');
            activityDetailModal.classList.remove('flex');
        }
    }

    function createActivityCard(activity) {
        const card = document.createElement('div');
        // The whole card opens the full report; the "View Full Report" button stays for keyboard users.
        card.className = "bg-white border border-gray-200/80 rounded-2xl overflow-hidden shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col group cursor-pointer";
        card.dataset.activity = JSON.stringify(activity);

        const fallbackImage = 'https://images.unsplash.com/photo-1488521787991-ed7bbaae773c?auto=format&fit=crop&w=600&q=80';
        const displayImage = escapeHtml(safeImageUrl(activity.image_url, fallbackImage));
        const photoCount = activityPhotos(activity).length;
        const photoCountBadge = photoCount > 1
            ? `<div class="absolute top-3 right-3 bg-gray-900/80 backdrop-blur-sm text-white text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-md border border-white/10">${photoCount} photos</div>`
            : '';
        const formattedDate = escapeHtml(new Date(activity.date).toLocaleDateString('en-US', {
            month: 'long', day: 'numeric', year: 'numeric'
        }));

        const activityTitle = activity.title || 'Program Activity';
        const activityLocation = activity.location || 'Unknown Location';
        const safeTitle = escapeHtml(`Caritas Libmanan Field Update: ${activityTitle} at ${activityLocation}`);
        const shortDescription = escapeHtml((activity.description || '').length > 100
            ? (activity.description || '').substring(0, 100) + '...'
            : (activity.description || 'No description provided.'));

        card.innerHTML = `
            <div class="relative h-48 overflow-hidden bg-gray-100">
              <img src="${displayImage}" alt="${safeTitle}" title="${safeTitle}" loading="lazy" class="w-full h-full object-cover group-hover:scale-105 transition duration-500 mix-blend-normal">
              ${photoCountBadge}
              <div class="absolute bottom-3 left-3 bg-gray-900/80 backdrop-blur-sm text-white text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-md border border-white/10 flex items-center space-x-1">
                <svg class="w-3 h-3 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"></path><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"></path></svg>
                <span>${escapeHtml(activity.location || 'Location Unknown')}</span>
              </div>
            </div>
            <div class="p-6 flex-grow flex flex-col justify-between space-y-4">
              <div class="space-y-2">
                <span class="text-xs font-semibold text-caritasCrimson tracking-wide uppercase block">${formattedDate}</span>
                <h3 class="font-heading font-extrabold text-xl text-deepCharcoal tracking-tight group-hover:text-caritasCrimson transition duration-150">${escapeHtml(activity.title || 'Untitled Activity')}</h3>
                <p class="text-sm text-gray-600 font-normal leading-relaxed">${shortDescription}</p>
              </div>
              <div class="pt-4 border-t border-gray-100 flex items-center justify-between mt-auto">
                <span class="text-[11px] font-bold text-gray-400 tracking-widest uppercase">Field Dispatch</span>
                <button type="button" class="view-full-report-btn text-xs font-bold text-caritasCrimson hover:text-red-900 flex items-center space-x-1">
                  <span>View Full Report</span>
                  <span>→</span>
                </button>
              </div>
            </div>
        `;
        return card;
    }

    function attachGalleryCardListeners() {
        if (!frameworkCards) return;
        frameworkCards.querySelectorAll('article[data-program]').forEach(card => {
            card.addEventListener('click', () => openProgramGallery(card));
            card.addEventListener('keydown', event => {
                if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    openProgramGallery(card);
                }
            });
        });
    }

    if (menuButton && mobileMenu) {
        menuButton.addEventListener('click', function () {
            const wasOpen = !mobileMenu.classList.contains('hidden');
            mobileMenu.classList.toggle('hidden');
            menuButton.setAttribute('aria-expanded', String(!wasOpen));
        });
    }

    if (frameworkCards && leftButton && rightButton) {
        const card = frameworkCards.querySelector('article');
        const scrollAmount = card ? card.offsetWidth + 24 : 360;

        leftButton.addEventListener('click', function () {
            frameworkCards.scrollBy({ left: -scrollAmount, behavior: 'smooth' });
        });

        rightButton.addEventListener('click', function () {
            frameworkCards.scrollBy({ left: scrollAmount, behavior: 'smooth' });
        });
    }

    attachGalleryCardListeners();

    if (programGalleryClose) {
        programGalleryClose.addEventListener('click', closeProgramGallery);
    }
    if (programGalleryModal) {
        programGalleryModal.addEventListener('click', event => {
            if (event.target === programGalleryModal) {
                closeProgramGallery();
            }
        });
    }
    document.addEventListener('keydown', event => {
        if (event.key === 'Escape') {
            closeProgramGallery();
            closeActivityDetailModal();
        }
        // Left/right arrow keys flip through the photos of the open report.
        const reportOpen = activityDetailModal && !activityDetailModal.classList.contains('hidden');
        if (reportOpen && activeGallery && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
            activeGallery.show(activeGallery.index + (event.key === 'ArrowRight' ? 1 : -1));
        }
    });

    if (activityDetailClose) {
        activityDetailClose.addEventListener('click', closeActivityDetailModal);
    }
    if (activityDetailModal) {
        activityDetailModal.addEventListener('click', event => {
            if (event.target === activityDetailModal) {
                closeActivityDetailModal();
            }
        });
    }

    const activitiesContainer = document.getElementById('activities-feed-container');
    if (activitiesContainer) {
        activitiesContainer.addEventListener('click', (event) => {
            // A click anywhere on a report card (photo, title, text or button) opens the full report.
            const card = event.target.closest('[data-activity]');
            if (card && card.dataset.activity) {
                openActivityDetailModal(JSON.parse(card.dataset.activity));
            }
        });
    }

    // ---- Recent Program Activities carousel ----
    // Shows the latest RECENT_ACTIVITY_LIMIT activities as slides: 1 per view on phones, 2 on tablets, 3 on desktop.
    // Slides with the arrows, dots, swipe, arrow keys, and on its own every few seconds
    // (paused on hover/focus, in background tabs, and for visitors who prefer reduced motion).

    const RECENT_ACTIVITY_LIMIT = 12;
    const CAROUSEL_AUTOPLAY_MS = 6000;

    const carousel = {
        root: document.getElementById('activities-carousel'),
        controls: document.getElementById('activities-carousel-controls'),
        dots: document.getElementById('activities-dots'),
        prev: document.getElementById('activities-prev'),
        next: document.getElementById('activities-next'),
        count: 0,
        index: 0,
        timer: null,
        paused: false
    };
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    function carouselVisibleCount() {
        if (window.matchMedia('(min-width: 1024px)').matches) return 3;
        if (window.matchMedia('(min-width: 768px)').matches) return 2;
        return 1;
    }

    function carouselMaxIndex() {
        return Math.max(0, carousel.count - carouselVisibleCount());
    }

    function goToSlide(index) {
        const container = document.getElementById('activities-feed-container');
        if (!container || !carousel.count) return;
        const visible = carouselVisibleCount();
        const maxIndex = carouselMaxIndex();
        // Wrap around at both ends.
        if (index > maxIndex) index = 0;
        if (index < 0) index = maxIndex;
        carousel.index = index;
        container.style.transform = `translateX(-${index * (100 / visible)}%)`;

        // Slides out of view are hidden from screen readers and keyboard focus.
        Array.from(container.children).forEach((slide, slideIndex) => {
            const inView = slideIndex >= index && slideIndex < index + visible;
            slide.setAttribute('aria-hidden', inView ? 'false' : 'true');
            slide.inert = !inView;
        });
        Array.from(carousel.dots.children).forEach((dot, dotIndex) => {
            const active = dotIndex === index;
            dot.className = `h-2.5 rounded-full transition-all duration-300 ${active ? 'w-6 bg-caritasCrimson' : 'w-2.5 bg-gray-300 hover:bg-gray-400'}`;
            dot.setAttribute('aria-current', active ? 'true' : 'false');
        });
    }

    function renderCarouselControls() {
        if (!carousel.controls) return;
        const maxIndex = carouselMaxIndex();
        carousel.dots.replaceChildren();
        if (maxIndex === 0) {
            carousel.controls.classList.add('hidden');
            carousel.controls.classList.remove('flex');
            return;
        }
        for (let i = 0; i <= maxIndex; i++) {
            const dot = document.createElement('button');
            dot.type = 'button';
            dot.setAttribute('aria-label', `Show activities starting from number ${i + 1}`);
            dot.addEventListener('click', () => { goToSlide(i); restartAutoplay(); });
            carousel.dots.appendChild(dot);
        }
        carousel.controls.classList.remove('hidden');
        carousel.controls.classList.add('flex');
    }

    function stopAutoplay() {
        clearInterval(carousel.timer);
        carousel.timer = null;
    }

    function restartAutoplay() {
        stopAutoplay();
        if (carousel.paused || document.hidden || prefersReducedMotion.matches || carouselMaxIndex() === 0) return;
        carousel.timer = setInterval(() => goToSlide(carousel.index + 1), CAROUSEL_AUTOPLAY_MS);
    }

    function setupCarousel(count) {
        carousel.count = count;
        carousel.index = 0;
        renderCarouselControls();
        goToSlide(0);
        restartAutoplay();
    }

    if (carousel.root) {
        carousel.prev.addEventListener('click', () => { goToSlide(carousel.index - 1); restartAutoplay(); });
        carousel.next.addEventListener('click', () => { goToSlide(carousel.index + 1); restartAutoplay(); });

        // Pause while the visitor is hovering or using the keyboard inside the carousel.
        const pause = () => { carousel.paused = true; stopAutoplay(); };
        const resume = () => { carousel.paused = false; restartAutoplay(); };
        carousel.root.addEventListener('mouseenter', pause);
        carousel.root.addEventListener('mouseleave', resume);
        carousel.root.addEventListener('focusin', pause);
        carousel.root.addEventListener('focusout', event => {
            if (!carousel.root.contains(event.relatedTarget)) resume();
        });
        carousel.root.addEventListener('keydown', event => {
            if (event.key === 'ArrowLeft') goToSlide(carousel.index - 1);
            if (event.key === 'ArrowRight') goToSlide(carousel.index + 1);
        });

        // Swipe on touch screens.
        let touchStartX = null;
        carousel.root.addEventListener('touchstart', event => {
            touchStartX = event.touches[0].clientX;
            stopAutoplay();
        }, { passive: true });
        carousel.root.addEventListener('touchend', event => {
            if (touchStartX === null) return;
            const deltaX = event.changedTouches[0].clientX - touchStartX;
            touchStartX = null;
            if (Math.abs(deltaX) > 40) goToSlide(carousel.index + (deltaX < 0 ? 1 : -1));
            restartAutoplay();
        });

        // Re-layout when the screen size changes how many cards fit.
        let lastVisible = carouselVisibleCount();
        window.addEventListener('resize', () => {
            const visible = carouselVisibleCount();
            if (visible === lastVisible) return;
            lastVisible = visible;
            renderCarouselControls();
            goToSlide(Math.min(carousel.index, carouselMaxIndex()));
            restartAutoplay();
        });

        // Don't slide while the tab is in the background.
        document.addEventListener('visibilitychange', restartAutoplay);
    }

    async function fetchRecentActivities() {
  const container = document.getElementById('activities-feed-container');
  if (!container) return;

  try {
    const response = await fetch(`${SUPABASE_URL}/rest/v1/project_activities?select=*&order=date.desc&limit=${RECENT_ACTIVITY_LIMIT}`, {
      method: 'GET',
      headers: {
        'apikey': SUPABASE_KEY,
        'Authorization': `Bearer ${SUPABASE_KEY}`,
        'Content-Type': 'application/json'
      }
    });

    if (!response.ok) {
        throw new Error(`Failed to fetch activities: ${response.status}`);
    }

    const activities = await response.json();
    renderActivitiesUI(activities);
  } catch (error) {
    console.error('Error syncing with project_activities table:', error);
    if (container) {
        container.innerHTML = `
            <div class="w-full text-center py-12">
                <p class="text-gray-500 font-medium">Could not load recent activities.</p>
                <p class="text-xs text-gray-400 mt-1">Please check the connection or try again later.</p>
            </div>
        `;
    }
  }
}

function renderActivitiesUI(activities) {
  const container = document.getElementById('activities-feed-container');
  if (!container) return;
  
  container.innerHTML = ''; // Clear existing content
  
  if (!activities || activities.length === 0) {
    container.innerHTML = `
        <div class="w-full text-center py-12">
            <p class="text-gray-500">No recent activities to display at the moment.</p>
        </div>
    `;
  } else {
      activities.forEach((activity, index) => {
          // Each card sits in a slide that is 1/1, 1/2 or 1/3 of the carousel width.
          const slide = document.createElement('div');
          slide.className = 'shrink-0 w-full md:w-1/2 lg:w-1/3 px-3 flex';
          slide.setAttribute('role', 'group');
          slide.setAttribute('aria-roledescription', 'slide');
          slide.setAttribute('aria-label', `${index + 1} of ${activities.length}`);
          const cardElement = createActivityCard(activity);
          cardElement.classList.add('w-full');
          slide.appendChild(cardElement);
          container.appendChild(slide);
      });
      setupCarousel(activities.length);
  }
}

fetchRecentActivities();

    // Donations page: show a placeholder if the QR image is missing (replaces an inline onerror handler).
    const donationQr = document.getElementById('donation-qr');
    if (donationQr) {
        const showQrPlaceholder = () => {
            const placeholder = document.createElement('span');
            placeholder.className = 'text-gray-400 text-sm';
            placeholder.textContent = 'QR Code Image Placeholder';
            donationQr.replaceWith(placeholder);
        };
        if (donationQr.complete && donationQr.naturalWidth === 0) showQrPlaceholder();
        else donationQr.addEventListener('error', showQrPlaceholder, { once: true });
    }
});

// Programs page: click a program photo to view it larger.
document.addEventListener('DOMContentLoaded', function () {
    const lightbox = document.getElementById('photo-lightbox');
    if (!lightbox) return;
    const image = document.getElementById('photo-lightbox-image');
    const caption = document.getElementById('photo-lightbox-caption');
    let lastTrigger = null;

    function closeLightbox() {
        if (lightbox.classList.contains('hidden')) return;
        lightbox.classList.add('hidden');
        lightbox.classList.remove('flex');
        if (lastTrigger) lastTrigger.focus();
    }

    document.addEventListener('click', function (event) {
        const trigger = event.target.closest('[data-lightbox]');
        if (trigger) {
            const thumbnail = trigger.querySelector('img');
            image.src = safeImageUrl(trigger.dataset.lightbox, 'images/OIP-17.png');
            image.alt = thumbnail ? thumbnail.alt : '';
            caption.textContent = trigger.dataset.caption || '';
            lastTrigger = trigger;
            lightbox.classList.remove('hidden');
            lightbox.classList.add('flex');
            document.getElementById('photo-lightbox-close').focus();
        } else if (event.target === lightbox || event.target.closest('#photo-lightbox-close')) {
            closeLightbox();
        }
    });
    document.addEventListener('keydown', function (event) {
        if (event.key === 'Escape') closeLightbox();
    });
});

// 404 page: "Go Back" button (falls back to the home page when there is no history).
document.addEventListener('click', function (event) {
    const backButton = event.target.closest('[data-go-back]');
    if (!backButton) return;
    event.preventDefault();
    if (window.history.length > 1 && document.referrer) window.history.back();
    else window.location.href = '/';
});

// Updates page: re-parse the Facebook embed once everything has loaded.
window.addEventListener('load', function () {
    if (document.querySelector('.fb-page') && window.FB) {
        FB.XFBML.parse();
    }
});