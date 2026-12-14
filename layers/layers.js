var wms_layers = [];


        var lyr_GoogleSatellite_0 = new ol.layer.Tile({
            'title': 'Google Satellite',
            'opacity': 1.000000,
            
            
            source: new ol.source.XYZ({
            attributions: ' ',
                url: 'https://mt1.google.com/vt/lyrs=s&x={x}&y={y}&z={z}'
            })
        });
var format_Batie_1 = new ol.format.GeoJSON();
var features_Batie_1 = format_Batie_1.readFeatures(json_Batie_1, 
            {dataProjection: 'EPSG:4326', featureProjection: 'EPSG:3857'});
var jsonSource_Batie_1 = new ol.source.Vector({
    attributions: ' ',
});
jsonSource_Batie_1.addFeatures(features_Batie_1);
cluster_Batie_1 = new ol.source.Cluster({
  distance: 30,
  source: jsonSource_Batie_1
});
var lyr_Batie_1 = new ol.layer.Vector({
                declutter: false,
                source:cluster_Batie_1, 
                style: style_Batie_1,
                popuplayertitle: 'Batie',
                interactive: true,
                title: '<img src="styles/legend/Batie_1.png" /> Batie'
            });
var group_PRO = new ol.layer.Group({
                                layers: [lyr_Batie_1,],
                                fold: 'open',
                                title: 'القنطرة PRO'});
var group_imgsat = new ol.layer.Group({
                                layers: [lyr_GoogleSatellite_0,],
                                fold: 'open',
                                title: 'img sat'});

lyr_GoogleSatellite_0.setVisible(true);lyr_Batie_1.setVisible(true);
var layersList = [group_imgsat,group_PRO];
lyr_Batie_1.set('fieldAliases', {'ID_Batie': 'ID_Batie', 'Dénominat': 'Dénominat', 'ID_Quartie': 'ID_Quartie', 'ID_Rue': 'ID_Rue', });
lyr_Batie_1.set('fieldImages', {'ID_Batie': 'TextEdit', 'Dénominat': 'TextEdit', 'ID_Quartie': 'TextEdit', 'ID_Rue': 'TextEdit', });
lyr_Batie_1.set('fieldLabels', {'ID_Batie': 'inline label - always visible', 'Dénominat': 'no label', 'ID_Quartie': 'no label', 'ID_Rue': 'no label', });
lyr_Batie_1.on('precompose', function(evt) {
    evt.context.globalCompositeOperation = 'normal';
});