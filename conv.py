import geopandas as gpd
import os

# Carpeta con el shapefile
shp_dir = r"C:/Users/jbbar/OneDrive/Documentos/tierra3/sensor-dashboard/public/conjunto_de_datos"
output_dir = r"C:/Users/jbbar/OneDrive/Documentos/tierra3/sensor-dashboard/public/map"
output_path = os.path.join(output_dir, "curva_nivel_l.geojson")

# Crear carpeta de salida si no existe
os.makedirs(output_dir, exist_ok=True)

# Solo procesar curva_nivel_l.shp
shp_name = "curva_nivel_l.shp"
shp_path = os.path.join(shp_dir, shp_name)

if os.path.exists(shp_path):
    # Leer shapefile
    gdf = gpd.read_file(shp_path)
    gdf['source_file'] = shp_name  # Opcional, para referencia
    # Guardar como GeoJSON
    gdf.to_file(output_path, driver='GeoJSON')
    print(f"✅ GeoJSON generado correctamente en: {output_path}")
else:
    print(f"❌ No se encontró el shapefile: {shp_name}")
