// Datos de tareas (definidos globalmente para las vistas)
window.currentFilter = 'all';
window.tasks = [
    {
        id: 1,
        title: "Presentación Personal",
        description: "Presenta quién eres, de dónde vienes y qué te gusta hacer. Habla durante 2 minutos.",
        expressions: [
            {
                phrase: "My name is [name] and I'm from [city/country]",
                example: "My name is John and I'm from London, England.",
                context: "Inicio de la presentación, información básica"
            },
            {
                phrase: "I work as a [profession] / I study [subject]",
                example: "I work as a software developer / I study computer science.",
                context: "Información profesional o académica"
            },
            {
                phrase: "In my free time, I enjoy [activity] and [activity]",
                example: "In my free time, I enjoy playing tennis and reading books.",
                context: "Hobbies y tiempo libre"
            },
            {
                phrase: "I'm passionate about [interest] because [reason]",
                example: "I'm passionate about technology because it helps solve real-world problems.",
                context: "Intereses personales con explicación"
            }
        ],
        questions: [
            "¿Cuál es tu trabajo ideal y por qué?",
            "¿Qué te gusta hacer los fines de semana?",
            "¿Cuáles son tus metas para el futuro?"
        ],
        vocabulary: {
            professions: ["teacher", "engineer", "doctor", "designer", "programmer"],
            hobbies: ["reading", "traveling", "cooking", "photography", "sports"],
            adjectives: ["passionate", "dedicated", "creative", "ambitious", "friendly"]
        },
        difficulty: "easy",
        level: "A1-A2",
        category: "Introducción"
    },
    {
        id: 2,
        title: "Entrevista de Trabajo",
        description: "Responde preguntas típicas de una entrevista laboral en inglés. Practica respuestas profesionales y convincentes.",
        expressions: [
            {
                phrase: "I have [number] years of experience in [field/skill]",
                example: "I have 5 years of experience in project management.",
                context: "Experiencia profesional"
            },
            {
                phrase: "My key strengths include [skill], [skill], and [skill]",
                example: "My key strengths include leadership, problem-solving, and communication.",
                context: "Fortalezas profesionales"
            },
            {
                phrase: "In my previous role at [company], I [achievement]",
                example: "In my previous role at ABC Corp, I led a team of 10 developers.",
                context: "Logros laborales"
            },
            {
                phrase: "I'm particularly interested in this position because [reason]",
                example: "I'm particularly interested in this position because it aligns with my career goals in AI development.",
                context: "Motivación por el puesto"
            }
        ],
        questions: [
            "¿Por qué deberíamos contratarte?",
            "¿Dónde te ves en 5 años?",
            "Describe una situación difícil en tu trabajo anterior y cómo la manejaste"
        ],
        vocabulary: {
            skills: ["leadership", "communication", "teamwork", "problem-solving", "adaptability"],
            achievements: ["increased", "improved", "developed", "managed", "implemented"],
            adjectives: ["proactive", "reliable", "efficient", "innovative", "detail-oriented"]
        },
        difficulty: "medium",
        level: "B1-B2",
        category: "Profesional"
    },
    {
        id: 3,
        title: "Ordenar en un Restaurante",
        description: "Practica cómo hacer un pedido en un restaurante en inglés, incluyendo preguntas sobre el menú y solicitudes especiales.",
        expressions: [
            {
                phrase: "I'd like to order [dish] with [side dish], please",
                example: "I'd like to order the grilled salmon with steamed vegetables, please.",
                context: "Hacer un pedido principal"
            },
            {
                phrase: "Could you recommend [type of dish]?",
                example: "Could you recommend a vegetarian option?",
                context: "Pedir recomendaciones"
            },
            {
                phrase: "Does this dish contain [ingredient]?",
                example: "Does this dish contain nuts? I'm allergic.",
                context: "Preguntar por ingredientes"
            },
            {
                phrase: "Could I have the bill/check, please?",
                example: "Could I have the bill, please? We're ready to pay.",
                context: "Pedir la cuenta"
            }
        ],
        questions: [
            "¿Cómo pedirías un plato especial que no está en el menú?",
            "¿Qué dirías si la comida no está a tu gusto?",
            "¿Cómo preguntarías por recomendaciones del chef?"
        ],
        vocabulary: {
            dishes: ["appetizer", "main course", "dessert", "beverage", "side dish"],
            cooking_methods: ["grilled", "fried", "baked", "steamed", "roasted"],
            dietary_terms: ["vegetarian", "vegan", "gluten-free", "dairy-free", "spicy"]
        },
        difficulty: "easy",
        level: "A1-A2",
        category: "Viajes"
    },
    {
        id: 4,
        title: "Debate sobre Tecnología",
        description: "Expresa tu opinión sobre el impacto de la tecnología en la sociedad. Desarrolla argumentos claros y convincentes.",
        expressions: [
            {
                phrase: "In my opinion, [technology/trend] has [impact] because [reason]",
                example: "In my opinion, social media has transformed communication because it enables instant global connectivity.",
                context: "Expresar opinión con justificación"
            },
            {
                phrase: "While [point A] is true, we must also consider [point B]",
                example: "While automation increases efficiency, we must also consider its impact on employment.",
                context: "Presentar contraargumentos"
            },
            {
                phrase: "Research has shown that [evidence/statistic]",
                example: "Research has shown that 70% of jobs will be affected by AI in the next decade.",
                context: "Respaldar argumentos con datos"
            },
            {
                phrase: "Looking ahead, I believe [technology] will [future impact]",
                example: "Looking ahead, I believe virtual reality will revolutionize education.",
                context: "Proyecciones futuras"
            }
        ],
        questions: [
            "¿Cómo crees que la inteligencia artificial afectará al empleo en el futuro?",
            "¿Cuáles son los beneficios y riesgos de las redes sociales?",
            "¿Cómo podemos asegurar que la tecnología beneficie a toda la sociedad?"
        ],
        vocabulary: {
            tech_terms: ["artificial intelligence", "automation", "cybersecurity", "blockchain", "cloud computing"],
            impact_words: ["revolutionary", "disruptive", "transformative", "innovative", "game-changing"],
            debate_phrases: ["furthermore", "nevertheless", "consequently", "however", "therefore"]
        },
        difficulty: "hard",
        level: "C1-C2",
        category: "Debate"
    }
];
