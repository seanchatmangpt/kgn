import { parse } from 'csv-parse/sync';

export function universalCsvToRDF(csvContent, baseURI = 'http://example.org/') {
  const records = parse(csvContent, {
    columns: true,
    skip_empty_lines: true,
    trim: true
  });

  if (!records || records.length === 0) return '';

  // Detect CSV type based on columns
  const firstRecord = records[0];
  const columns = Object.keys(firstRecord);

  let converter;
  if (columns.includes('shipment_id') && columns.includes('supplier')) {
    converter = supplyChainToRDF;
  } else if (columns.includes('order_id') && columns.includes('product_category')) {
    converter = ecommerceToRDF;
  } else if (columns.includes('experiment_id') && columns.includes('researcher')) {
    converter = researchToRDF;
  } else if (columns.includes('sensor_id') && columns.includes('sensor_type')) {
    converter = smartCityToRDF;
  } else if (columns.includes('student_id') && columns.includes('course')) {
    converter = educationToRDF;
  } else {
    converter = genericToRDF;
  }

  return converter(records, baseURI);
}

function supplyChainToRDF(records, baseURI) {
  let ttl = `@prefix : <${baseURI}> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

`;

  records.forEach(record => {
    ttl += `:${record.shipment_id} a :Shipment ;
    :supplier "${record.supplier}" ;
    :product "${record.product}" ;
    :quantity ${record.quantity} ;
    :unit_price ${record.unit_price} ;
    :warehouse "${record.warehouse}" ;
    :destination "${record.destination}" ;
    :transit_days ${record.transit_days} ;
    :status "${record.status}" ;
    :quality_score ${record.quality_score} ;
    :date "${record.date}"^^xsd:date .

`;
  });

  return ttl;
}

function ecommerceToRDF(records, baseURI) {
  let ttl = `@prefix : <${baseURI}> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

`;

  records.forEach(record => {
    ttl += `:${record.order_id} a :Order ;
    :date "${record.date}"^^xsd:date ;
    :customer_id "${record.customer_id}" ;
    :product_category "${record.product_category}" ;
    :product_name "${record.product_name}" ;
    :quantity ${record.quantity} ;
    :unit_price ${record.unit_price} ;
    :discount ${record.discount} ;
    :payment_method "${record.payment_method}" ;
    :shipping_method "${record.shipping_method}" ;
    :customer_segment "${record.customer_segment}" ;
    :region "${record.region}" .

`;
  });

  return ttl;
}

function researchToRDF(records, baseURI) {
  let ttl = `@prefix : <${baseURI}> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

`;

  records.forEach(record => {
    ttl += `:${record.experiment_id} a :Experiment ;
    :date "${record.date}"^^xsd:date ;
    :researcher "${record.researcher}" ;
    :compound "${record.compound}" ;
    :concentration ${record.concentration} ;
    :temperature ${record.temperature} ;
    :ph ${record.ph} ;
    :reaction_time ${record.reaction_time} ;
    :yield_percent ${record.yield_percent} ;
    :purity ${record.purity} ;
    :method "${record.method}" ;
    :catalyst "${record.catalyst}" ;
    :success ${record.success} .

`;
  });

  return ttl;
}

function smartCityToRDF(records, baseURI) {
  let ttl = `@prefix : <${baseURI}> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

`;

  records.forEach((record, index) => {
    ttl += `:Reading${index + 1} a :SensorReading ;
    :sensor_id "${record.sensor_id}" ;
    :timestamp "${record.timestamp}"^^xsd:dateTime ;
    :location "${record.location}" ;
    :sensor_type "${record.sensor_type}" ;
    :measurement "${record.measurement}" ;
    :value ${record.value} ;
    :unit "${record.unit}" ;
    :alert_level "${record.alert_level}" ;
    :zone "${record.zone}" .

`;
  });

  return ttl;
}

function educationToRDF(records, baseURI) {
  let ttl = `@prefix : <${baseURI}> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

`;

  records.forEach((record, index) => {
    ttl += `:Progress${index + 1} a :Progress ;
    :student_id "${record.student_id}" ;
    :course "${record.course}" ;
    :module "${record.module}" ;
    :completion_date "${record.completion_date}"^^xsd:date ;
    :score ${record.score} ;
    :time_spent_hours ${record.time_spent_hours} ;
    :attempts ${record.attempts} ;
    :grade "${record.grade}" ;
    :learning_style "${record.learning_style}" ;
    :engagement_level "${record.engagement_level}" .

`;
  });

  return ttl;
}

function genericToRDF(records, baseURI) {
  let ttl = `@prefix : <${baseURI}> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

`;

  records.forEach((record, index) => {
    ttl += `:Entity${index + 1} a :Entity `;

    for (const [key, value] of Object.entries(record)) {
      // Simple type detection
      if (!isNaN(value) && value !== '') {
        ttl += `;\n    :${key} ${value} `;
      } else {
        ttl += `;\n    :${key} "${value}" `;
      }
    }

    ttl += '.\n\n';
  });

  return ttl;
}