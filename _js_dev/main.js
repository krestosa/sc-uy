$(function(){

	parralaxSlider()
	normSlider()
	makBotoneraStore()
	botoneraFirstItem()

	//MODAL
	if ($.fn.nyroModal) {
	$('.modalNorm').nyroModal();

	$('.modalReservas').nyroModal({
		sizes: {
			// initW: 262,
			// initH: height,
			// minW: width,
			// minH: height,
			w: 262,
			h: 380
		}
	});

	}

	//SLKICK
	if ($.fn.slicknav && $('#menuMobile').length) $('#menuMobile').slicknav();

	//imgLiquid
	$('.imgLiquidNoFill').imgLiquid({fill:false});
	$('.imgLiquidResFit').imgLiquid({fill:false, responsive:true});
	$('.imgLiquidResFill').imgLiquid({fill:true, responsive:true});

	/**/
	if ($.fn.cycle) sliderInternal()
	if ($.fn.nyroModal && $('.modalNorm').length) modalesConLink()
	accordions()
	emptyRows()

	//Remove last dashed
	$('.dashed').prev().css('border-bottom', 0)

	$('.YTvideo').fancybox({
		openEffect  : 'none',
		closeEffect : 'none',
		width: '90%',
		height: '90%',
		autoSize: false,
		closeClick: false,
		closeBtn: true,
		openEffect: 'none',
		wrapCSS: 'closeAlt',
		closeEffect: 'none',
		padding: 0,
		margin: 10,
		helpers : {
			media : {}
		}
	});


});
$(window).load(function() {
	modalesHome()
	noFoto()
});

function modalesHome(){
	if ($(".modalNormPOPHOME").length){
		setTimeout(function() {$(".modalNormPOPHOME").click() }, 500)
	}
};

function emptyRows(){
	$('.row').each(function(){
		var obj = $(this).html()
		var inobj = String(obj).split(" ", "")
		var inobjL = inobj.length
		if (inobjL === 0){
			$(this).addClass('empty')
		}
	})
}



var lastLinkPop = ''
var lastLinkPopTar = ''
function modalesConLink(){
	$('.modalNorm').on('click', function(){
		lastLinkPop = ''
		lastLinkPopTar  = ''
		if ($(this).attr('data-suburl')){
			lastLinkPop  = $(this).attr('data-suburl')
			lastLinkPopTar = $(this).attr('target')
		}
	})
	$('.nyroModalImage img').livequery(function() {
		if (lastLinkPop !== '' && lastLinkPop !== null && lastLinkPop.length > 5){
			$(this).css('cursor', 'pointer')
			$(this).on('click', function(){
				if (lastLinkPopTar.toLowerCase().indexOf('blank') === -1){
					window.location.href =  lastLinkPop
				}else{
					window.open(lastLinkPop);
				}
			})
		}
	});
}
/*AUX*/
function getURLParameter(name, link) {
	return decodeURI((RegExp(name + '=' + '(.+?)(&|$)').exec(link)||[,null])[1]);
}


function sliderInternal(){
	$('.sliderInternal').after('<div id="navslider">')
	.cycle({
		speed: 600,
		timeout: 3000,
		width: "100%",
		slides: "> .containerSlide",
		pager:  '#navslider'
	});

	$('.sliderInternalEsp').after('')
	.cycle({
		speed: 600,
		timeout: 3000,
		width: "100%",
		slides: "> .containerSlide",
	});
	$('.backgSlideLeft2').on('click', function(){
		$(this).closest('.sliderInternalEsp').cycle('prev');
	})
	$('.backgSlideRight2').on('click', function(){
		$(this).closest('.sliderInternalEsp').cycle('next');
	})

	/*Boton que abre galeria en Nuestros espacios*/
	$('.JSviewGal').on('click', function(){
		$(this).closest('.panel').find(".galAbs").removeClass("close")
		return false
	})
	$('.JSviewMap').on('click', function(){
		$(this).closest('.panel').find(".galAbs").addClass("close")
		return false
	})

	//Saca los controles si hay solo una image
	$('.sliderInternalEsp, .sliderInternalEsp').each(function(){
		if ($('.containerSlide', this).length < 20){
			$('.controls', this).hide()
		}
	})
}


/*PARALLAX*/
function parralaxSlider(){
	if (!$('.cycleslideshow').length) return;
	var timeOut = 4000;
	var Speed = 600;
	var cssTransforms = Boolean ($('.csstransforms').length)
	var minDevice = Boolean ($('body').width() < 480 )
	if (cssTransforms && !minDevice && $('#sceneParallax').length){
		var scene = document.getElementById('sceneParallax');
		var parallax = new Parallax(scene);
		$('.cycleslideshow').attr("data-cycle-auto-height","1600:600")
		$('.parallaxSlideDammy').remove()

		/*FIX BUG RARO*/
		$('#sceneParallax').css("-webkit-transform-style", "initial")
		timeOut = 0
	}else{
		$('.parallaxSlide').remove()
		if ($('body.home').length){
			timeOut = 0
		}
	}
	if (!cssTransforms){
		Speed = 10
	}
	if (minDevice){
		$('.imgSlider').addClass('imgSliderMob')
		var propStr = String("1600:" + 600*1.4)
		$('.cycleslideshow').attr("data-cycle-auto-height", propStr)
	}
	setTimeout(function() {
		$('.cycleslideshow').attr("data-cycle-pause-on-hover", "true")
		$('.cycleslideshow').addClass('loaded')
		$('.cycleslideshow').cycle({
			speed: Speed,
			timeout: timeOut,
			width: "100%",
			slides: "> li"
		});
	}, 1);
	$('.backgSlideLeft').on('click', function(){
		$('.cycleslideshow').cycle('prev');
	})
	$('.backgSlideRight').on('click', function(){
		$('.cycleslideshow').cycle('next');
	})
}



/*PARALLAX*/
function normSlider(){

	var home = $('.newSlideSlickHome');
	if (home.length) {
		var reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
		var duration = 180;
		home.slick({
			lazyLoad: false,
			infinite: true,
			arrows: true,
			dots: false,
			autoplay: !reduced.matches && !document.hidden,
			autoplaySpeed: 6000,
			pauseOnHover: true,
			useTransform: true,
			waitForAnimate: true,
			cssEase: 'cubic-bezier(.23, 1, .32, 1)',
			speed: reduced.matches ? 0 : duration
		});
		var slider = home.slick('getSlick');
		var requests = [];
		var scheduled = false;
		var slideHandler = slider.slideHandler;
		var swipeStart = slider.swipeStart;
		var swipeMove = slider.swipeMove;
		var swipeEnd = slider.swipeEnd;
		var swipeDirection = slider.swipeDirection;
		var touchGesture = null;
		var prepared = new Map(), ready = new Set();
		function normalIndex(index) { return ((index % slider.slideCount) + slider.slideCount) % slider.slideCount; }
		function prepare(index) {
			index = normalIndex(index);
			if (ready.has(index)) return Promise.resolve(true);
			if (prepared.has(index)) return prepared.get(index);
			var images = Array.from(home[0].querySelectorAll('.slick-slide[data-slick-index] img')).filter(function(img){return normalIndex(Number(img.closest('.slick-slide').dataset.slickIndex)) === index;});
			var task = Promise.all(images.map(function(img){
				var src = img.dataset.slideSrc || img.getAttribute('src');
				if (!src) return Promise.resolve(false);
				img.loading = 'eager';
				if (!img.getAttribute('src')) img.src = src;
				return img.decode ? img.decode().then(function(){return true;},function(){return img.complete && img.naturalWidth > 0;}) : new Promise(function(resolve){if(img.complete)resolve(img.naturalWidth>0);else{img.addEventListener('load',function(){resolve(true);},{once:true});img.addEventListener('error',function(){resolve(false);},{once:true});}});
			})).then(function(results){var ok=results.length>0&&results.every(Boolean);if(ok)ready.add(index);prepared.delete(index);return ok;});
			prepared.set(index,task);return task;
		}
		function warmAdjacent(){prepare(slider.currentSlide);prepare(slider.currentSlide+1);prepare(slider.currentSlide-1);}
		warmAdjacent();

		// Slick's legacy swipe handler recalculates direction on every move.
		// Lock the first meaningful direction instead, so a vertical scroll
		// can never become a horizontal slide later in the same gesture.
		function cancelTouch() {
			if (slider.swipeLeft != null && !slider.animating) {
				slider.setCSS(slider.getLeft(slider.currentSlide));
			}
			slider.swipeLeft = null;
			slider.dragging = false;
			slider.touchObject = {};
			slider.shouldClick = false;
		}
		slider.swipeStart = function (event) {
			var touches = event.originalEvent && event.originalEvent.touches;
			if (touches) {
				if (touches.length !== 1 || paperOpen()) {
					cancelTouch();
					touchGesture = { axis: 'vertical' };
					return false;
				}
				var point = touches[0];
				touchGesture = { x: point.clientX, y: point.clientY, axis: null };
				this.shouldClick = true;
			}
			return swipeStart.call(this, event);
		};
		slider.swipeMove = function (event) {
			var touches = event.originalEvent && event.originalEvent.touches;
			if (!touches) return swipeMove.call(this, event);
			if (!touchGesture) return false;
			if (touches.length !== 1 || paperOpen()) {
				touchGesture.axis = 'vertical';
				cancelTouch();
				return false;
			}
			if (touchGesture.axis === 'vertical') return false;
			if (!touchGesture.axis) {
				var dx = Math.abs(touches[0].clientX - touchGesture.x);
				var dy = Math.abs(touches[0].clientY - touchGesture.y);
				if (Math.max(dx, dy) < 8) return false;
				// Require clear horizontal intent; uncertain diagonal motion
				// belongs to the page, not the carousel.
				touchGesture.axis = dx >= 1.5 * dy ? 'horizontal' : 'vertical';
				if(touchGesture.axis==='horizontal'){
					var target=normalIndex(slider.currentSlide+(touches[0].clientX<touchGesture.x?1:-1));
					if(!ready.has(target)){prepare(target);touchGesture.axis='vertical';}
				}
				if (touchGesture.axis === 'vertical') {
					cancelTouch();
					return false;
				}
			}
			return swipeMove.call(this, event);
		};
		slider.swipeDirection = function () {
			if (touchGesture && touchGesture.axis === 'horizontal') {
				return this.touchObject.curX < this.touchObject.startX ?
					(this.options.rtl ? 'right' : 'left') : (this.options.rtl ? 'left' : 'right');
			}
			return swipeDirection.call(this);
		};
		var autoPlayIterator = slider.autoPlayIterator;
		function paperOpen() { return document.body.classList.contains('n-menu-abierto') || !!document.querySelector(".n-modal.is-abierto, .n-modal[data-paper-closing]"); }

		function drain() {
			if (scheduled || !requests.length) return;
			scheduled = true;
			setTimeout(function () {
				scheduled = false;
				if (slider.unslicked || paperOpen() || slider.animating || slider.dragging || !requests.length) return;
				var request = requests[0], target = slider.currentSlide + request.offset;
				if(!ready.has(normalIndex(target))){
					scheduled=true;
					prepare(target).then(function(ok){scheduled=false;if(!ok)requests.shift();drain();});return;
				}
				requests.shift();
				slideHandler.call(slider, target, request.sync, request.immediate);
				drain();
			}, 0);
		}

		slider.slideHandler = function (index, sync, immediate) {
			if (paperOpen()) return;
			if (!this.animating && !this.dragging && !requests.length && !scheduled && ready.has(normalIndex(index))) {
				return slideHandler.call(this, index, sync, immediate);
			}
			var offset = index - this.currentSlide;
			if (offset) requests.push({ offset: offset, sync: sync, immediate: immediate });
			drain();
		};
		slider.swipeEnd = function (event) {
			var result;
			if (touchGesture) {
				if (touchGesture.axis === 'vertical' || event.type === 'touchcancel' || paperOpen()) {
					cancelTouch();
				} else if (touchGesture.axis === 'horizontal') {
					result = swipeEnd.call(this, event);
				} else {
					// A tap below the intent threshold is still a normal link.
					this.dragging = false;
					this.touchObject = {};
					this.shouldClick = true;
				}
				touchGesture = null;
			} else {
				result = swipeEnd.call(this, event);
			}
			drain();
			return result;
		};
		slider.autoPlayIterator = function () {
			if (!paperOpen() && !touchGesture && !this.animating && !this.dragging && !requests.length && !scheduled) {
				autoPlayIterator.call(this);
			}
		};
		home.on('afterChange', function(){warmAdjacent();drain();});
		var hovering = home[0].matches(':hover'), focused = home[0].contains(document.activeElement);
		function syncAutoplay() {
			slider.options.autoplay = !reduced.matches;
			slider.options.speed = reduced.matches ? 0 : duration;
			if (paperOpen()) requests.length = 0;
			if (paperOpen() || reduced.matches || hovering || focused || document.hidden) home.slick('slickPause');
			else home.slick('slickPlay');
		}
		home.on('mouseenter', function () { hovering = true; syncAutoplay(); });
		home.on('mouseleave', function () { hovering = false; syncAutoplay(); });
		home.on('focusin', function () { focused = true; syncAutoplay(); });
		home.on('focusout', function (e) { if (!home[0].contains(e.relatedTarget)) { focused = false; syncAutoplay(); } });
		if (reduced.addEventListener) reduced.addEventListener('change', syncAutoplay);
		document.addEventListener('visibilitychange', syncAutoplay);
		function orderChanged() { syncAutoplay(); }
		document.addEventListener('negra:abierto', orderChanged);
		document.addEventListener('negra:cerrado', orderChanged);
		document.addEventListener('negra:salida-completa', orderChanged);
		document.addEventListener('negra:menu', orderChanged);
		home.on('afterChange', function () { if (paperOpen()) syncAutoplay(); });
		syncAutoplay();
	}

	if (!$('.cycleslideshowIn').length) return;
	var timeOut = 4000
	var Speed = 600
	var cssTransforms = Boolean ($('.csstransforms').length)
	var minDevice = Boolean ($('body').width() < 480 )
	if (cssTransforms && !minDevice && $('#sceneParallax').length){
		timeOut = 0
	}
	if (!cssTransforms){
		Speed = 100
	}
	if (minDevice){
		$('.imgSlider').addClass('imgSliderMob')
		var propStr = String("1600:" + 600*1.4)
		$('.cycleslideshowIn').attr("data-cycle-auto-height", propStr)
	}
	setTimeout(function() {
		$('.cycleslideshowIn').attr("data-cycle-pause-on-hover", "true")
		$('.cycleslideshowIn').addClass('loaded')
		$('.cycleslideshowIn').cycle({
			speed: Speed,
			timeout: timeOut,
			width: "100%",
			slides: "> li"
		});
	}, 1);
	$('.backgSlideLeft').on('click', function(){
		$('.cycleslideshowIn').cycle('prev');
	})
	$('.backgSlideRight').on('click', function(){
		$('.cycleslideshowIn').cycle('next');
	})

}


function makBotoneraStore(){
	$('.botoneraSC > li > a').click(abrebotonera);
	function abrebotonera(){
		if ($(this).attr('href') == '#') {
			var miLi = $(this).closest('li')
			if (miLi.hasClass('open')){
				//SI ESTA ABIERTO, CIERRA
				$('.botoneraSC > li').removeClass('open');
			}else{
				$('.botoneraSC > li').removeClass('open');
				miLi.addClass('open');
			}
			return false;
		}
	}
}


function accordions(){
	//Si hay solo un accordion (salvo en delivery que tiene el suyo propio)
	if ($('body.delivery').length ===0){
		if ($('.accordion-toggle').length === 1 && $('.accordion-toggle').closest('.panel').find('.collapse').length === 1){
			$('.accordion-toggle').eq(0).click()
		}
	}
	$('a.accordion-toggle').closest('.panel-heading').on('click', function(e){
		if ($(e.target).hasClass('panel-heading')){
			e.stopPropagation();
			$(this).find('a.accordion-toggle').trigger('click');
			return false
		}
	})
}

function botoneraFirstItem(){
	$("ul.nav > li:not(.onlyMobile)").eq(0).addClass ('firstBot')
}

function noFoto(){
	$(".sliderInternalEsp").each(function(){
		if(! $(this).find('img').length){
			$(this).closest('.panel-body').find('.JSviewMap').click()
		}
	})
	$('.panel-body p:empty:not([class])').remove()
}


