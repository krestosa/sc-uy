function getParameterByName(name) {
	name = name.replace(/[\[]/, "\\[").replace(/[\]]/, "\\]");
	var regex = new RegExp("[\\?&]" + name + "=([^&#]*)"),
	results = regex.exec(location.search);
	return results == null ? "" : decodeURIComponent(results[1].replace(/\+/g, " "));
}

//?tipo=compartir&dev=1&url=http%3A%2F%2Fpserver1%2Fsushiclub%2Fnuestros_espacios.php%3Fprovincia%3D2%26sucname%3DCapital%20II#

function agregaramigo (el){
	var obj = $(el.toElement)
	obj.hide()
	var group = obj.closest('.form-group')
	group.next().show().next().show()
}

$(document).ready(function() {
	$("option").filter(function(index) {return 'Prespuesto' === $(this).text(); }).text("Presupuesto")

	//Saca la opción de compartir
	$('option[value="compartir"]')[0].style.visibility = 'hidden';
	$(window).load(function() {	setTimeout(function() {
		$('option[value="compartir"]')[0].remove()
	}, 100);});

	if (getParameterByName('tipo') != 'compartir') return;
	$('h2').text("Compartir")
	$('.form_motivo').hide()

	//if (getParameterByName('dev') != '1') return;
	$('.amigo2, .amigo3, .amigo4, .amigo5').hide()

	$('.btnagregaramigo').on('click', agregaramigo)
});