# Mini-Engine Semantic Web Capabilities

## Overview
The Mini-Engine is a general-purpose RDF processing engine that leverages the full power of OWL ontologies, SHACL validation, and SPARQL queries. While demonstrated with financial reports, it can handle ANY semantic web use case.

## OWL Ontology Capabilities

### Class Hierarchies
```turtle
# Deep inheritance structures
:Vehicle a owl:Class .
:Car rdfs:subClassOf :Vehicle .
:ElectricCar rdfs:subClassOf :Car .
:Tesla rdfs:subClassOf :ElectricCar .

# Multiple inheritance
:AmphibiousVehicle rdfs:subClassOf :Vehicle, :Boat .
```

### Property Definitions
```turtle
# Object Properties with domains and ranges
:hasEngine a owl:ObjectProperty ;
    rdfs:domain :Vehicle ;
    rdfs:range :Engine ;
    owl:inverseOf :powersVehicle .

# Datatype Properties with restrictions
:hasSpeed a owl:DatatypeProperty ;
    rdfs:domain :Vehicle ;
    rdfs:range xsd:decimal ;
    rdfs:comment "Speed in km/h" .

# Functional Properties (only one value allowed)
:hasVIN a owl:FunctionalProperty ;
    rdfs:domain :Vehicle ;
    rdfs:range xsd:string .

# Transitive Properties
:hasAncestor a owl:TransitiveProperty .
# If A hasAncestor B, and B hasAncestor C, then A hasAncestor C
```

### Complex Class Expressions
```turtle
# Union Classes
:Transportation owl:unionOf (:Car :Bike :Plane :Ship) .

# Intersection Classes
:HybridCar owl:intersectionOf (
    :Car
    [ a owl:Restriction ;
      owl:onProperty :hasFuelType ;
      owl:hasValue :Electric ]
    [ a owl:Restriction ;
      owl:onProperty :hasFuelType ;
      owl:hasValue :Gasoline ]
) .

# Complement Classes
:NonElectricVehicle owl:complementOf :ElectricVehicle .

# Enumerated Classes
:TrafficLight owl:oneOf (:Red :Yellow :Green) .
```

### Property Restrictions
```turtle
# Cardinality Restrictions
:Family a owl:Class ;
    rdfs:subClassOf [
        a owl:Restriction ;
        owl:onProperty :hasParent ;
        owl:maxCardinality 2
    ] ;
    rdfs:subClassOf [
        a owl:Restriction ;
        owl:onProperty :hasChild ;
        owl:minCardinality 0
    ] .

# Value Restrictions
:Vegetarian a owl:Class ;
    owl:equivalentClass [
        a owl:Restriction ;
        owl:onProperty :eats ;
        owl:allValuesFrom :Plant
    ] .

# Has Value Restrictions
:American a owl:Class ;
    owl:equivalentClass [
        a owl:Restriction ;
        owl:onProperty :hasNationality ;
        owl:hasValue :USA
    ] .
```

### Advanced OWL Features
```turtle
# Property Chains
:hasUncle owl:propertyChainAxiom (:hasParent :hasBrother) .

# Disjoint Classes
:Male owl:disjointWith :Female .

# Equivalent Classes
:Person owl:equivalentClass :Human .

# Symmetric Properties
:isMarriedTo a owl:SymmetricProperty .

# Asymmetric Properties
:isParentOf a owl:AsymmetricProperty .

# Reflexive Properties
:knows a owl:ReflexiveProperty .
# Everyone knows themselves

# Irreflexive Properties
:isParentOf a owl:IrreflexiveProperty .
# No one is their own parent
```

## SHACL Validation Capabilities

### Basic Shape Validation
```turtle
# Node Shape with multiple constraints
:PersonShape a sh:NodeShape ;
    sh:targetClass :Person ;
    sh:property [
        sh:path :name ;
        sh:minCount 1 ;
        sh:maxCount 1 ;
        sh:datatype xsd:string ;
        sh:minLength 1 ;
        sh:maxLength 100 ;
        sh:pattern "^[A-Za-z ]+$" ;
        sh:message "Name must be 1-100 alphabetic characters"
    ] ;
    sh:property [
        sh:path :age ;
        sh:datatype xsd:integer ;
        sh:minInclusive 0 ;
        sh:maxInclusive 150
    ] ;
    sh:property [
        sh:path :email ;
        sh:nodeKind sh:Literal ;
        sh:pattern "^[^@]+@[^@]+\\.[^@]+$"
    ] .
```

### Advanced SHACL Constraints
```turtle
# Logical Constraints
:AdultShape a sh:NodeShape ;
    sh:targetClass :Person ;
    sh:and (
        [ sh:property [ sh:path :age ; sh:minInclusive 18 ] ]
        [ sh:property [ sh:path :hasID ; sh:minCount 1 ] ]
    ) .

:ParentOrGuardianShape a sh:NodeShape ;
    sh:or (
        [ sh:property [ sh:path :isParent ; sh:hasValue true ] ]
        [ sh:property [ sh:path :isGuardian ; sh:hasValue true ] ]
    ) .

:NotMinorShape a sh:NodeShape ;
    sh:not [
        sh:property [
            sh:path :age ;
            sh:maxExclusive 18
        ]
    ] .

# Conditional Constraints (sh:xone - exactly one)
:PaymentMethodShape a sh:NodeShape ;
    sh:xone (
        [ sh:property [ sh:path :creditCard ; sh:minCount 1 ] ]
        [ sh:property [ sh:path :bankAccount ; sh:minCount 1 ] ]
        [ sh:property [ sh:path :paypal ; sh:minCount 1 ] ]
    ) .
```

### Property Path Expressions
```turtle
# Sequence Paths
:GrandchildShape a sh:NodeShape ;
    sh:property [
        sh:path ( :hasChild :hasChild ) ;
        sh:nodeKind sh:IRI
    ] .

# Alternative Paths
:NameShape a sh:NodeShape ;
    sh:property [
        sh:path [ sh:alternativePath ( :firstName :givenName ) ] ;
        sh:minCount 1
    ] .

# Inverse Paths
:ParentShape a sh:NodeShape ;
    sh:property [
        sh:path [ sh:inversePath :hasParent ] ;
        sh:class :Person
    ] .

# Zero or More Paths
:DescendantShape a sh:NodeShape ;
    sh:property [
        sh:path [ sh:zeroOrMorePath :hasChild ] ;
        sh:class :Person
    ] .

# One or More Paths
:AncestorShape a sh:NodeShape ;
    sh:property [
        sh:path [ sh:oneOrMorePath :hasParent ] ;
        sh:maxCount 100
    ] .
```

### SHACL-SPARQL Constraints
```turtle
# Custom SPARQL Constraints
:UniqueEmailShape a sh:NodeShape ;
    sh:targetClass :User ;
    sh:sparql [
        a sh:SPARQLConstraint ;
        sh:message "Email must be unique" ;
        sh:select """
            PREFIX : <http://example.org/>
            SELECT $this
            WHERE {
                $this :email ?email .
                ?other :email ?email .
                FILTER (?other != $this)
            }
        """
    ] .

# Complex Business Rules
:CreditLimitShape a sh:NodeShape ;
    sh:targetClass :Customer ;
    sh:sparql [
        sh:message "Credit limit exceeded" ;
        sh:select """
            SELECT $this
            WHERE {
                $this :creditLimit ?limit ;
                      :currentBalance ?balance .
                FILTER (?balance > ?limit)
            }
        """
    ] .
```

### SHACL Rules (Advanced)
```turtle
# Inference Rules
:InferenceRules a sh:RuleShape ;
    sh:targetClass :Person ;
    sh:rule [
        a sh:SPARQLRule ;
        sh:construct """
            CONSTRUCT {
                $this :isAdult true
            }
            WHERE {
                $this :age ?age .
                FILTER (?age >= 18)
            }
        """
    ] .
```

## SPARQL Query Capabilities

### Basic Queries
```sparql
# SELECT with multiple patterns
SELECT ?person ?name ?age ?occupation
WHERE {
    ?person a :Person ;
            :name ?name ;
            :age ?age ;
            :hasOccupation ?occupation .
    ?occupation :salary ?salary .
    FILTER (?salary > 50000)
}
ORDER BY DESC(?salary)
LIMIT 100
```

### Advanced Query Features
```sparql
# Aggregations with GROUP BY and HAVING
SELECT ?department
       (COUNT(?employee) AS ?headcount)
       (AVG(?salary) AS ?avgSalary)
       (MIN(?salary) AS ?minSalary)
       (MAX(?salary) AS ?maxSalary)
       (SUM(?salary) AS ?totalPayroll)
WHERE {
    ?employee :worksIn ?department ;
              :salary ?salary .
}
GROUP BY ?department
HAVING (COUNT(?employee) > 5)
ORDER BY DESC(?avgSalary)

# Subqueries
SELECT ?person ?income ?avgIncome
WHERE {
    ?person :income ?income .
    {
        SELECT (AVG(?inc) AS ?avgIncome)
        WHERE {
            ?p :income ?inc
        }
    }
    FILTER (?income > ?avgIncome * 2)
}

# OPTIONAL patterns
SELECT ?person ?name ?phone ?email
WHERE {
    ?person :name ?name .
    OPTIONAL { ?person :phone ?phone }
    OPTIONAL { ?person :email ?email }
}

# UNION patterns
SELECT ?entity ?type
WHERE {
    { ?entity a :Company . BIND("Company" AS ?type) }
    UNION
    { ?entity a :Person . BIND("Person" AS ?type) }
    UNION
    { ?entity a :Organization . BIND("Organization" AS ?type) }
}

# Named Graphs
SELECT ?graph ?subject ?predicate ?object
WHERE {
    GRAPH ?graph {
        ?subject ?predicate ?object
    }
}

# Property Paths in SPARQL
SELECT ?person ?ancestor
WHERE {
    ?person :hasParent+ ?ancestor .  # One or more
    # ?person :hasParent* ?ancestor . # Zero or more
    # ?person :hasParent? ?ancestor . # Zero or one
    # ?person (:hasParent|:hasStepParent)+ ?ancestor . # Alternatives
    # ?person :hasParent/:hasSibling ?uncleOrAunt . # Sequence
}
```

### CONSTRUCT Queries
```sparql
# Build new RDF graphs
CONSTRUCT {
    ?person a :HighEarner ;
            :income ?income ;
            :taxBracket "High" .
}
WHERE {
    ?person :income ?income .
    FILTER (?income > 200000)
}

# Graph transformation
CONSTRUCT {
    ?child :hasGrandparent ?grandparent
}
WHERE {
    ?child :hasParent ?parent .
    ?parent :hasParent ?grandparent .
}
```

### DESCRIBE Queries
```sparql
# Get all information about resources
DESCRIBE ?person
WHERE {
    ?person :name "John Doe"
}
```

### ASK Queries
```sparql
# Boolean queries
ASK {
    ?person :name "John Doe" ;
            :age ?age .
    FILTER (?age >= 18)
}
```

### Advanced SPARQL Features
```sparql
# VALUES clause for inline data
SELECT ?person ?status
WHERE {
    VALUES ?status { "Active" "Pending" }
    ?person :accountStatus ?status
}

# BIND for computed values
SELECT ?product ?price ?tax ?total
WHERE {
    ?product :price ?price .
    BIND (?price * 0.08 AS ?tax)
    BIND (?price + ?tax AS ?total)
}

# EXISTS and NOT EXISTS
SELECT ?person
WHERE {
    ?person a :Person .
    FILTER EXISTS {
        ?person :hasChild ?child
    }
    FILTER NOT EXISTS {
        ?person :isRetired true
    }
}

# Complex FILTERs
SELECT ?event ?date
WHERE {
    ?event :date ?date .
    FILTER (
        ?date > "2024-01-01"^^xsd:date &&
        ?date < "2024-12-31"^^xsd:date &&
        (MONTH(?date) = 6 || MONTH(?date) = 12)
    )
}

# String operations
SELECT ?person ?name
WHERE {
    ?person :name ?name .
    FILTER (
        STRLEN(?name) > 5 &&
        CONTAINS(LCASE(?name), "smith") &&
        STRSTARTS(?name, "Dr.")
    )
}

# Mathematical functions
SELECT ?circle ?area ?circumference
WHERE {
    ?circle :radius ?r .
    BIND (3.14159 * ?r * ?r AS ?area)
    BIND (2 * 3.14159 * ?r AS ?circumference)
}

# Date/Time operations
SELECT ?event ?duration
WHERE {
    ?event :startTime ?start ;
           :endTime ?end .
    BIND (?end - ?start AS ?duration)
    FILTER (YEAR(?start) = 2024)
}

# COALESCE for default values
SELECT ?person ?displayName
WHERE {
    ?person a :Person .
    OPTIONAL { ?person :nickname ?nick }
    OPTIONAL { ?person :firstName ?first }
    OPTIONAL { ?person :fullName ?full }
    BIND (COALESCE(?nick, ?first, ?full, "Unknown") AS ?displayName)
}

# IF conditions
SELECT ?employee ?salary ?level
WHERE {
    ?employee :salary ?salary .
    BIND (
        IF(?salary > 100000, "Senior",
        IF(?salary > 50000, "Mid",
        "Junior")) AS ?level
    )
}
```

### Federated Queries
```sparql
# Query multiple endpoints
SELECT ?drug ?disease
WHERE {
    SERVICE <http://drugbank.org/sparql> {
        ?drug :treats ?disease
    }
    SERVICE <http://diseases.org/sparql> {
        ?disease :severity "High"
    }
}
```

## Real-World Use Cases

### 1. Knowledge Graphs
```turtle
# Movie Database Ontology
:Movie a owl:Class .
:Actor a owl:Class .
:Director a owl:Class .
:Genre a owl:Class .

:actedIn a owl:ObjectProperty ;
    rdfs:domain :Actor ;
    rdfs:range :Movie .

:directed a owl:ObjectProperty ;
    rdfs:domain :Director ;
    rdfs:range :Movie .

# Query: Find actors who have worked with specific director
SELECT ?actor ?movie
WHERE {
    ?movie :director :ChristopherNolan .
    ?actor :actedIn ?movie .
}
```

### 2. Healthcare Ontologies
```turtle
# Medical Ontology
:Disease a owl:Class .
:Symptom a owl:Class .
:Treatment a owl:Class .

:hasSymptom a owl:ObjectProperty ;
    rdfs:domain :Disease ;
    rdfs:range :Symptom .

:contraindicated a owl:ObjectProperty ;
    rdfs:domain :Treatment ;
    rdfs:range :Disease .

# SHACL: Validate treatment plans
:TreatmentPlanShape a sh:NodeShape ;
    sh:targetClass :TreatmentPlan ;
    sh:sparql [
        sh:message "Treatment is contraindicated for patient condition" ;
        sh:select """
            SELECT $this
            WHERE {
                $this :prescribes ?treatment ;
                      :forPatient ?patient .
                ?patient :hasCondition ?condition .
                ?treatment :contraindicated ?condition .
            }
        """
    ] .
```

### 3. Supply Chain Management
```turtle
# Supply Chain Ontology
:Supplier a owl:Class .
:Product a owl:Class .
:Warehouse a owl:Class .

:supplies a owl:ObjectProperty ;
    rdfs:domain :Supplier ;
    rdfs:range :Product ;
    owl:propertyChainAxiom (:manufactures :ships) .

# Query: Track product provenance
SELECT ?product ?supplier ?warehouse ?date
WHERE {
    ?product :manufacturedBy ?supplier ;
             :storedIn ?warehouse ;
             :receivedDate ?date .
    OPTIONAL {
        ?product :batchNumber ?batch ;
                 :expiryDate ?expiry .
    }
}
ORDER BY ?date
```

### 4. Social Networks
```turtle
# Social Network Ontology
:Person a owl:Class .
:Post a owl:Class .

:follows a owl:ObjectProperty ;
    rdfs:domain :Person ;
    rdfs:range :Person .

:likes a owl:ObjectProperty ;
    rdfs:domain :Person ;
    rdfs:range :Post .

# Query: Find influencers
SELECT ?person (COUNT(?follower) AS ?followerCount)
WHERE {
    ?follower :follows ?person .
}
GROUP BY ?person
HAVING (COUNT(?follower) > 10000)
ORDER BY DESC(?followerCount)
```

### 5. IoT Sensor Networks
```turtle
# IoT Ontology
:Sensor a owl:Class .
:Reading a owl:Class .
:Location a owl:Class .

:hasReading a owl:ObjectProperty ;
    rdfs:domain :Sensor ;
    rdfs:range :Reading .

# SHACL: Validate sensor readings
:SensorReadingShape a sh:NodeShape ;
    sh:targetClass :Reading ;
    sh:property [
        sh:path :temperature ;
        sh:minInclusive -50 ;
        sh:maxInclusive 150 ;
        sh:message "Temperature out of valid range"
    ] ;
    sh:property [
        sh:path :timestamp ;
        sh:datatype xsd:dateTime ;
        sh:minCount 1
    ] .

# Query: Detect anomalies
SELECT ?sensor ?reading ?value ?avgValue
WHERE {
    ?sensor :hasReading ?reading .
    ?reading :value ?value ;
             :timestamp ?time .
    {
        SELECT ?sensor (AVG(?v) AS ?avgValue)
        WHERE {
            ?sensor :hasReading ?r .
            ?r :value ?v .
        }
        GROUP BY ?sensor
    }
    FILTER (?value > ?avgValue * 2 || ?value < ?avgValue * 0.5)
}
```

### 6. Regulatory Compliance
```turtle
# Compliance Ontology
:Regulation a owl:Class .
:Requirement a owl:Class .
:Evidence a owl:Class .

:compliesWith a owl:ObjectProperty ;
    rdfs:domain :Organization ;
    rdfs:range :Regulation .

# SHACL: Validate compliance
:GDPRComplianceShape a sh:NodeShape ;
    sh:targetClass :DataProcessor ;
    sh:property [
        sh:path :hasPrivacyPolicy ;
        sh:minCount 1
    ] ;
    sh:property [
        sh:path :dataRetentionPeriod ;
        sh:maxInclusive 730 ; # Max 2 years
    ] ;
    sh:property [
        sh:path :hasDataProtectionOfficer ;
        sh:minCount 1
    ] .
```

## Advanced Integration Patterns

### Multi-Ontology Integration
```turtle
# Merge multiple domain ontologies
@prefix finance: <http://finance.org/> .
@prefix legal: <http://legal.org/> .
@prefix hr: <http://hr.org/> .

:Employee owl:equivalentClass hr:Person .
:Contract owl:equivalentClass legal:Agreement .
:Revenue owl:equivalentClass finance:Income .
```

### Reasoning Chains
```sparql
# Transitive closure for hierarchies
SELECT ?subordinate ?manager
WHERE {
    ?subordinate :reportsTo+ ?manager .
}

# Property chains for inference
CONSTRUCT {
    ?person :hasUncle ?uncle
}
WHERE {
    ?person :hasParent ?parent .
    ?parent :hasBrother ?uncle .
}
```

### Temporal Reasoning
```sparql
# Version-aware queries
SELECT ?entity ?property ?value ?validFrom ?validTo
WHERE {
    ?entity ?property ?value .
    ?statement :subject ?entity ;
               :predicate ?property ;
               :object ?value ;
               :validFrom ?validFrom ;
               :validTo ?validTo .
    FILTER (?validFrom <= NOW() && ?validTo > NOW())
}
```

## Performance Optimization

### Query Optimization
```sparql
# Use specific types early
SELECT ?person ?salary
WHERE {
    ?person a :Employee .  # Filter early
    ?person :salary ?salary .
    FILTER (?salary > 100000)
}

# Avoid expensive operations in filters
# Bad:
FILTER (STRLEN(?name) > 10)
# Good: Pre-compute if possible
```

### Index-Aware Patterns
```turtle
# Design ontology for efficient querying
:Transaction a owl:Class ;
    rdfs:comment "Index on :date, :amount, :account" .
```

## Conclusion

The Mini-Engine supports the FULL semantic web stack:
- **OWL**: Complete OWL 2 DL reasoning
- **SHACL**: Advanced validation with SPARQL extensions
- **SPARQL**: Full SPARQL 1.1 query language

This makes it suitable for ANY domain requiring semantic data processing, validation, and querying - from financial reports to knowledge graphs, healthcare to IoT, and beyond.