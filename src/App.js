import React, { useState, useEffect, useRef } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, ResponsiveContainer } from 'recharts';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader';
//import io from "socket.io-client";

const BatteryGauge = ({ percentage }) => {
  const radius = 40;
  const strokeWidth = 10;
  const normalizedRadius = radius - strokeWidth / 2;
  const circumference = normalizedRadius * 2 * Math.PI;
  const strokeDashoffset =
    circumference - (percentage / 100) * circumference;

  // Colores dinámicos
  let color = "#22c55e"; // verde
  if (percentage <= 70 && percentage > 40) color = "#facc15"; // amarillo
  else if (percentage <= 40 && percentage > 20) color = "#f97316"; // naranja
  else if (percentage <= 20) color = "#ef4444"; // rojo

  return (
    <div className="relative w-20 h-20 flex items-center justify-center">
      <svg height={radius * 2} width={radius * 2} className="-rotate-90">
        <circle
          stroke="#374151"
          fill="transparent"
          strokeWidth={strokeWidth}
          r={normalizedRadius}
          cx={radius}
          cy={radius}
        />
        <circle
          stroke={color}
          fill="transparent"
          strokeWidth={strokeWidth}
          strokeDasharray={circumference + " " + circumference}
          style={{
            strokeDashoffset,
            transition: "stroke-dashoffset 0.5s, stroke 0.5s"
          }}
          r={normalizedRadius}
          cx={radius}
          cy={radius}
        />
      </svg>
      <span className="absolute text-white font-bold text-sm">
        {percentage}%
      </span>
    </div>
  );
};

// Componente para gráficas individuales
const SensorChart = ({ title, data, color, unit, onClick, isHovered }) => (
  <div 
    className={`bg-gray-900 border border-gray-700 rounded-lg p-4 transition-all duration-300 ${
      isHovered ? 'ring-2 ring-blue-500 shadow-lg' : 'hover:border-gray-600'
    }`}
    onClick={onClick}
    style={{ cursor: 'pointer' }}
  >
    <h3 className="text-white text-sm font-medium mb-2 uppercase tracking-wide">{title}</h3>
    <div className="h-24">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data}>
          <Line type="monotone" dataKey="value" stroke={color} strokeWidth={2} dot={false} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
    <div className="mt-2 text-right">
      <span className="text-2xl font-bold text-white">
        {data.length > 0 ? data[data.length - 1].value.toFixed(1) : '0.0'}
      </span>
      <span className="text-gray-400 ml-1 text-sm">{unit}</span>
    </div>
  </div>
);

// Componente para gráfica ampliada
const ExpandedChart = ({ title, data, color, unit, onClose }) => (
  <div className="bg-gray-900 border border-gray-700 rounded-lg p-6 mb-8 relative">
    <button onClick={onClose} className="absolute top-2 right-2 text-gray-400 hover:text-white">✕</button>
    <h2 className="text-white text-xl font-bold mb-4 uppercase tracking-wide">{title} - Vista Ampliada</h2>
    <div className="h-64">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data}>
          <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
          <XAxis dataKey="time" stroke="#9CA3AF" />
          <YAxis stroke="#9CA3AF" />
          <Line type="monotone" dataKey="value" stroke={color} strokeWidth={3} dot={{ fill: color, strokeWidth: 2, r: 4 }} />
        </LineChart>
      </ResponsiveContainer>
    </div>
    <div className="mt-4 text-right">
      <span className="text-3xl font-bold text-white">{data.length > 0 ? data[data.length - 1].value.toFixed(2) : '0.00'}</span>
      <span className="text-gray-400 ml-2">{unit}</span>
    </div>
  </div>
);

// Componente del mapa con Three.js y GeoJSON 2D
const MapComponent = () => {
  const mountRef = useRef(null);

  useEffect(() => {
    if (!mountRef.current) return;
    const mount = mountRef.current;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x1f2937);

    const width = mount.clientWidth;
    const height = mount.clientHeight;

    const camera = new THREE.OrthographicCamera(
      width / -2, width / 2, height / 2, height / -2, 1, 1000
    );
    camera.position.z = 10;

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(width, height);
    mount.appendChild(renderer.domElement);

    // OrbitControls para zoom y pan
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableRotate = false; // Bloquea rotación para mantener mapa 2D
    controls.zoomSpeed = 1.2;
    controls.panSpeed = 0.8;
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;

    fetch('/map/geojson_filtrado.geojson')
      .then(res => res.json())
      .then(geojson => {
        let allCoords = [];
        geojson.features.forEach(f => {
          const g = f.geometry;
          if (g.type === 'Point') allCoords.push(g.coordinates);
          else if (g.type === 'MultiPoint') allCoords.push(...g.coordinates);
          else if (g.type === 'LineString') allCoords.push(...g.coordinates);
          else if (g.type === 'MultiLineString') g.coordinates.forEach(line => allCoords.push(...line));
          else if (g.type === 'Polygon') g.coordinates.forEach(ring => allCoords.push(...ring));
          else if (g.type === 'MultiPolygon') g.coordinates.forEach(poly => poly.forEach(ring => allCoords.push(...ring)));
        });

        const lons = allCoords.map(c => c[0]);
        const lats = allCoords.map(c => c[1]);
        const offsetX = (Math.min(...lons) + Math.max(...lons)) / 2;
        const offsetY = (Math.min(...lats) + Math.max(...lats)) / 2;

        const scale = 0.01;

        const decimate = (coords, step = 10) => coords.filter((_, i) => i % step === 0);

        geojson.features.forEach(f => {
          const g = f.geometry;
          const transform = coord => new THREE.Vector3(
            (coord[0] - offsetX) * scale,
            (coord[1] - offsetY) * scale,
            0
          );

          if (g.type === 'Point') {
            const pointsGeom = new THREE.BufferGeometry().setFromPoints([transform(g.coordinates)]);
            const pointsMat = new THREE.PointsMaterial({ color: 0x0000ff, size: 5 });
            scene.add(new THREE.Points(pointsGeom, pointsMat));
          } else if (g.type === 'MultiPoint') {
            const pointsGeom = new THREE.BufferGeometry().setFromPoints(g.coordinates.map(transform));
            const pointsMat = new THREE.PointsMaterial({ color: 0x0000ff, size: 5 });
            scene.add(new THREE.Points(pointsGeom, pointsMat));
          } else if (g.type === 'LineString') {
            const geometry = new THREE.BufferGeometry().setFromPoints(decimate(g.coordinates, 10).map(transform));
            scene.add(new THREE.Line(geometry, new THREE.LineBasicMaterial({ color: 0xff0000 })));
          } else if (g.type === 'MultiLineString') {
            g.coordinates.forEach(line => {
              const geometry = new THREE.BufferGeometry().setFromPoints(decimate(line, 10).map(transform));
              scene.add(new THREE.Line(geometry, new THREE.LineBasicMaterial({ color: 0xff0000 })));
            });
          } else if (g.type === 'Polygon') {
            g.coordinates.forEach(ring => {
              const geometry = new THREE.BufferGeometry().setFromPoints(decimate(ring, 10).map(transform));
              scene.add(new THREE.LineLoop(geometry, new THREE.LineBasicMaterial({ color: 0x00ff00 })));
            });
          } else if (g.type === 'MultiPolygon') {
            g.coordinates.forEach(poly => {
              poly.forEach(ring => {
                const geometry = new THREE.BufferGeometry().setFromPoints(decimate(ring, 10).map(transform));
                scene.add(new THREE.LineLoop(geometry, new THREE.LineBasicMaterial({ color: 0x00ff00 })));
              });
            });
          }
        });
      });

    const animate = () => {
      requestAnimationFrame(animate);
      controls.update(); // Necesario para damping
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      if (mount && renderer.domElement) mount.removeChild(renderer.domElement);
      renderer.dispose();
    };
  }, []);

  return (
    <div className="bg-gray-900 border border-gray-700 rounded-lg p-6">
      <h2 className="text-white text-xl font-bold mb-4 uppercase tracking-wide">Mapa de la zona</h2>
      <div ref={mountRef} className="h-96 w-full rounded border border-gray-600"></div>
    </div>
  );
};




const RocketModel = ({ rotX, rotY, rotZ }) => {
  const mountRef = useRef(null);
  const rocketRef = useRef(null);

  useEffect(() => {
    if (!mountRef.current) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x1f2937);

    const camera = new THREE.PerspectiveCamera(75, 1, 0.1, 1000);
    camera.position.set(0, 2, 8);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(400, 400);
    mountRef.current.appendChild(renderer.domElement);

    scene.add(new THREE.AmbientLight(0xffffff, 0.6));
    const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
    directionalLight.position.set(10, 10, 5);
    scene.add(directionalLight);

    const loader = new OBJLoader();
    loader.load('/rocket.obj', object => {
      rocketRef.current = object;
      object.scale.set(0.01, 0.01, 0.01);
      object.rotation.x = Math.PI / 2;
      object.position.set(0, -4, 0);
      scene.add(object);
    });

    const animate = () => {
      requestAnimationFrame(animate);
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      if (mountRef.current && renderer.domElement) mountRef.current.removeChild(renderer.domElement);
      renderer.dispose();
    };
  }, []);

useEffect(() => {
  if (!rocketRef.current) return;

  const deg2rad = Math.PI / 180;
  
  // Crear rotación inicial
  const initialRotation = new THREE.Euler(0, 0, 0, "XYZ");
  const initialQuaternion = new THREE.Quaternion().setFromEuler(initialRotation);
  
  // Crear rotación de sensores
  const sensorRotation = new THREE.Euler(
   -1* Math.PI / 2 -rotX * deg2rad,  // Pitch
    -1* Math.PI / 2 +rotY * deg2rad,  // Roll
    rotZ * deg2rad,  // Yaw
    "XYZ"
  );
  const sensorQuaternion = new THREE.Quaternion().setFromEuler(sensorRotation);
  
  // Combinar ambas rotaciones
  rocketRef.current.quaternion.multiplyQuaternions(initialQuaternion, sensorQuaternion);

}, [rotX, rotY, rotZ]);

  return (
    <div className="bg-gray-900 border border-gray-700 rounded-lg p-6">
      <h2 className="text-white text-xl font-bold mb-4 uppercase tracking-wide">Estado Cohete</h2>
      <div className="flex justify-center">
        <div ref={mountRef} className="rounded border border-gray-600"></div>
      </div>
    </div>
  );
};






const SensorDashboard = () => {
  const [sensorData, setSensorData] = useState({
    temperatura: [], presion: [], humedad: [],
    inclinacionX: [], inclinacionY: [], inclinacionZ: [],
    rotX: [], rotY: [], rotZ: []
  });
  const [hoveredChart, setHoveredChart] = useState(null);
  const [battery, setBattery] = useState(100);

  // 🔋 Simulación descarga de batería
  useEffect(() => {
    const interval = setInterval(() => {
      setBattery(prev => {
        const newValue = prev - Math.random() * 2;
        return newValue > 0 ? Math.round(newValue) : 0;
      });
    }, 2000);
    return () => clearInterval(interval);
  }, []);

  // 📡 WebSocket para recibir datos
  useEffect(() => {
    const socket = new WebSocket("ws://localhost:8080");

    socket.onopen = () => console.log("✅ Conectado al WebSocket del servidor");

    socket.onmessage = (event) => {
      const values = event.data.split(",").map(v => parseFloat(v.trim()));

      if (values.length >= 19) {
        const timestamp = new Date().toLocaleTimeString();
        setSensorData(prev => {
          const maxPoints = 50;
          const newData = { ...prev };

          // --- BME ---
          newData.temperatura = [...newData.temperatura, { time: timestamp, value: values[0] }].slice(-maxPoints);
          newData.presion     = [...newData.presion,     { time: timestamp, value: values[1] }].slice(-maxPoints);
          newData.humedad     = [...newData.humedad,     { time: timestamp, value: values[2] }].slice(-maxPoints);

          // --- Acelerómetro (g) ---
          const accX = values[3];
          const accY = values[4];
          const accZ = values[5];

          // Calcular inclinaciones (grados)
          const pitch = Math.atan2(-accX, Math.sqrt(accY * accY + accZ * accZ)) * (180 / Math.PI);
          const roll  = Math.atan2(accY, accZ) * (180 / Math.PI);

          newData.inclinacionX = [...newData.inclinacionX, { time: timestamp, value: pitch }].slice(-maxPoints);
          newData.inclinacionY = [...newData.inclinacionY, { time: timestamp, value: roll }].slice(-maxPoints);
          newData.inclinacionZ = [...newData.inclinacionZ, { time: timestamp, value: 0 }].slice(-maxPoints);

          // --- Giroscopio (°/s) ---
          newData.rotX = [...newData.rotX, { time: timestamp, value: values[6] }].slice(-maxPoints);
          newData.rotY = [...newData.rotY, { time: timestamp, value: values[7] }].slice(-maxPoints);
          newData.rotZ = [...newData.rotZ, { time: timestamp, value: values[8] }].slice(-maxPoints);

          return newData;
        });
      }
    };

    return () => socket.close();
  }, []);

  // Configuración de gráficas
  const chartConfigs = [
    { key: 'temperatura', title: 'Temperatura', color: '#ef4444', unit: '°C' },
    { key: 'presion', title: 'Presión', color: '#3b82f6', unit: 'hPa' },
    { key: 'humedad', title: 'Humedad', color: '#10b981', unit: '%' },
    { key: 'inclinacionX', title: 'Pitch (Inclinación X)', color: '#f59e0b', unit: '°' },
    { key: 'inclinacionY', title: 'Roll (Inclinación Y)', color: '#8b5cf6', unit: '°' },
    { key: 'inclinacionZ', title: 'Yaw (Inclinación Z)', color: '#ec4899', unit: '°' },
    { key: 'rotX', title: 'Rotación Giroscopio X', color: '#22c55e', unit: '°/s' },
    { key: 'rotY', title: 'Rotación Giroscopio Y', color: '#3b82f6', unit: '°/s' },
    { key: 'rotZ', title: 'Rotación Giroscopio Z', color: '#ef4444', unit: '°/s' }
  ];

 const inclinations = {
  pitch: sensorData.inclinacionX.at(-1)?.value || 0,
  roll:  sensorData.inclinacionY.at(-1)?.value || 0,
  yaw:   sensorData.inclinacionZ.at(-1)?.value || 0,
  rotX:  sensorData.rotX.at(-1)?.value || 0,
  rotY:  sensorData.rotY.at(-1)?.value || 0,
  rotZ:  sensorData.rotZ.at(-1)?.value || 0
};

  return (
    <div className="min-h-screen bg-gray-800 p-6">
      <div className="max-w-7xl mx-auto">

        {/* Header */}
        <div className="relative flex items-center justify-between mb-8">
          <div className="flex items-center gap-4 absolute left-1/2 transform -translate-x-1/2">
            <h1 className="text-3xl font-bold text-white uppercase tracking-wide">
              Astra Rocketry
            </h1>
          </div>
          <div className="ml-auto">
            <BatteryGauge percentage={battery} />
          </div>
        </div>

        {/* Gráfica expandida */}
        {hoveredChart && (
          <ExpandedChart
            title={chartConfigs.find(c => c.key === hoveredChart).title}
            data={sensorData[hoveredChart]}
            color={chartConfigs.find(c => c.key === hoveredChart).color}
            unit={chartConfigs.find(c => c.key === hoveredChart).unit}
            onClose={() => setHoveredChart(null)}
          />
        )}

        {/* Grid de gráficas */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
          {chartConfigs.map(config => (
            <SensorChart
              key={config.key}
              title={config.title}
              data={sensorData[config.key]}
              color={config.color}
              unit={config.unit}
              onClick={() => setHoveredChart(config.key)}
              isHovered={hoveredChart === config.key}
            />
          ))}
        </div>

        {/* Mapa y modelo 3D */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <MapComponent />
         <RocketModel
  rotX={inclinations.pitch}
  rotY={inclinations.roll}
  rotZ={inclinations.yaw}
/>
        </div>

        <div className="mt-8 text-center text-gray-500 text-sm">
          <p>🌐 Sistema de Monitoreo de Sensores v1.0 - Datos en tiempo real desde COM3</p>
        </div>
      </div>
    </div>
  );
};

export default SensorDashboard;