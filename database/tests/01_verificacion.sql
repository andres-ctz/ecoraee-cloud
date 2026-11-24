\echo '--- Tablas y conteos'
SELECT 'organizacion' t, count(*) FROM organizacion UNION ALL SELECT 'usuario',count(*) FROM usuario UNION ALL SELECT 'centro',count(*) FROM centro
UNION ALL SELECT 'dispositivo',count(*) FROM dispositivo UNION ALL SELECT 'historial_estado',count(*) FROM historial_estado
UNION ALL SELECT 'evaluacion_tecnica',count(*) FROM evaluacion_tecnica UNION ALL SELECT 'cierre_trazabilidad',count(*) FROM cierre_trazabilidad
UNION ALL SELECT 'arista_red',count(*) FROM arista_red;
\echo '--- Dispositivos por estado'
SELECT e.codigo, count(*) FROM dispositivo d JOIN estado e ON e.id=d.estado_id GROUP BY e.codigo ORDER BY min(e.id);
\echo '--- Historial del dispositivo 1'
SELECT ea.codigo AS desde, en.codigo AS hasta FROM historial_estado h LEFT JOIN estado ea ON ea.id=h.estado_anterior_id JOIN estado en ON en.id=h.estado_nuevo_id WHERE dispositivo_id=1 ORDER BY h.id;
\echo '--- Prueba: transicion invalida (dispositivo 12 REGISTRADO -> CERRADO)'
DO $$ BEGIN PERFORM fn_cambiar_estado(12,'CERRADO',1); EXCEPTION WHEN OTHERS THEN RAISE NOTICE 'OK bloqueado: %', SQLERRM; END $$;
\echo '--- Prueba: evaluar sin clasificacion'
DO $$ BEGIN PERFORM fn_cambiar_estado(12,'RECOLECTADO',1); PERFORM fn_cambiar_estado(12,'EVALUADO',1); EXCEPTION WHEN OTHERS THEN RAISE NOTICE 'OK bloqueado: %', SQLERRM; END $$;
\echo '--- Prueba: rollback atomico (estado de 12 tras el fallo)'
SELECT e.codigo FROM dispositivo d JOIN estado e ON e.id=d.estado_id WHERE d.id=12;
\echo '--- Prueba: duplicado de serie'
DO $$ BEGIN INSERT INTO dispositivo (numero_serie,categoria_id,marca_id,organizacion_generadora_id,peso_kg) VALUES ('SN-DEMO-0001',1,1,2,3); EXCEPTION WHEN unique_violation THEN RAISE NOTICE 'OK duplicado bloqueado'; END $$;
