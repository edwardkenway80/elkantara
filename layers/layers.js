var wms_layers = [];


        var lyr_GoogleSatellite_0 = new ol.layer.Tile({
            'title': 'Google Satellite',
            'opacity': 1.000000,
            
            
            source: new ol.source.XYZ({
            attributions: ' ',
                url: 'https://mt1.google.com/vt/lyrs=s&x={x}&y={y}&z={z}'
            })
        });
var jsonSource_Batie_1 = new ol.source.Vector({attributions: ' '});
cluster_Batie_1 = new ol.source.Cluster({
  distance: window.matchMedia('(pointer: coarse)').matches ? 54 : 38,
  source: jsonSource_Batie_1
});
var lyr_Batie_1 = new ol.layer.Vector({
                declutter: true,
                source:cluster_Batie_1, 
                style: style_Batie_1,
                popuplayertitle: 'لوحات مداخل البنايات',
                interactive: true,
                title: '<img src="styles/legend/Batie_1.png" /> لوحات مداخل البنايات'
            });
var jsonSource_Rue = new ol.source.Vector({attributions: ' '});
var lyr_Rue = new ol.layer.Vector({
    source: jsonSource_Rue,
    style: function(feature, resolution) {
        var name = String(feature.get('Dénominat') || '');
        var outline = new ol.style.Style({stroke: new ol.style.Stroke({color: 'rgba(255,255,255,0.95)', width: 7})});
        var line = new ol.style.Style({stroke: new ol.style.Stroke({color: '#087fbb', width: 3})});
        if (resolution < 3 && name) line.setText(new ol.style.Text({text: name, font: 'bold 12px sans-serif', placement: 'line', fill: new ol.style.Fill({color: '#123047'}), stroke: new ol.style.Stroke({color: '#fff', width: 3}), overflow: true}));
        return [outline, line];
    },
    interactive: true,
    title: 'الشوارع'
});
lyr_Rue.setZIndex(20);
lyr_Batie_1.setZIndex(30);
var group_PRO = new ol.layer.Group({
                                layers: [lyr_Rue, lyr_Batie_1],
                                fold: 'open',
                                title: 'القنطرة PRO'});
var group_imgsat = new ol.layer.Group({
                                layers: [lyr_GoogleSatellite_0,],
                                fold: 'open',
                                title: 'img sat'});

lyr_GoogleSatellite_0.setVisible(true);lyr_Rue.setVisible(true);lyr_Batie_1.setVisible(false);
var layersList = [group_imgsat,group_PRO];
lyr_Batie_1.set('fieldAliases', {'ID_Batie': 'ID_Batie', 'Dénominat': 'Dénominat', 'ID_Quartie': 'ID_Quartie', 'ID_Rue': 'ID_Rue', });
lyr_Batie_1.set('fieldImages', {'ID_Batie': 'TextEdit', 'Dénominat': 'TextEdit', 'ID_Quartie': 'TextEdit', 'ID_Rue': 'TextEdit', });
lyr_Batie_1.set('fieldLabels', {'ID_Batie': 'inline label - always visible', 'Dénominat': 'no label', 'ID_Quartie': 'no label', 'ID_Rue': 'no label', });
lyr_Batie_1.on('precompose', function(evt) {
    evt.context.globalCompositeOperation = 'normal';
});