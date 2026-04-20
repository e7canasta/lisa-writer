
  # Wave 1 Unificada del Editor Procurement

  ## Resumen

  - Construir la Wave 1 sobre un fork mínimo de docx-editor, usado solo como kernel de parseo, edición y serialización DOCX.
  - La entrega obligatoria es clause-native: identidad estable de Article y Clause, provenance persistente dentro del .docx, 5 reglas piloto de playbook y un shell usable por abogados.
  - La capa de Sentence sale del critical path. Queda como anexo opcional async con dirty/pending/valid, spaCy y SentenceReconciler.
  - El corte de integración para esta ola es MockKnowledgeAdapter + contrato estable; no depende de un KB real.

  ## Cambios de implementación

  - docx-core-fork: única cirugía permitida en el kernel para parsear y serializar SDT article: y clause:. Queda prohibido tocar layout/painter en Wave 1.
  - contract-extensions: ArticleExtension, ClauseExtension, IdAssignmentPlugin, ProvenanceMark, BindingMark, ConstraintRefMark y StarterContractKit. El modelo base de la ola es ContractDocument -> Article ->
    Clause -> block+.
  - provenance-engine: ProvenanceStore event-sourced in-memory, JustificationManager, DriftDetector y CustomXmlPartBridge. El log viaja en customXml/contractGraph.xml y se rehidrata al importar.
  - knowledge-adapter: IKnowledgeAdapter como frontera estable, MockKnowledgeAdapter completo para producto/tests y RestKnowledgeAdapter solo skeleton host-ready.
  - playbook-engine: RuleEngine puro con 5 reglas piloto, PlaybookEvaluator, PlaybookWorkerBridge y ConflictDetector contra contrato padre/MSA.
  - contract-editor-react: ContractEditorShell con ribbon de salud, inspector contextual de cláusula y drawer de biblioteca; sin chat lateral ni loop generativo en esta ola.
  - Toda inserción agéntica queda fuera del alcance funcional de Wave 1, pero la arquitectura preserva la regla de que cualquier cambio futuro de agente entre como tracked change.

  ## Cadencia cerrada

  - W1: fork mínimo + hooks SDT + CI.
  - W2: Article/Clause + IdAssignmentPlugin + test de round-trip de IDs.
  - W3: marks semánticos + StarterContractKit + MANIFEST.json del paquete.
  - W4: ProvenanceStore + tipos de evento + proyecciones básicas.
  - W5: CustomXmlPartBridge + DriftDetector + JustificationManager.
  - W6: IKnowledgeAdapter + MockKnowledgeAdapter + templates/cláusulas/reglas mockeadas.
  - W7: RuleEngine con 5 reglas piloto + evaluador síncrono.
  - W8: worker bridge + conflicto MSA↔WO + benchmark de documentos largos.
  - W9: shell integrado con provenance, playbook y clause library.
  - W10: hardening, E2E final, Word round-trip y cierre de invariantes.
  - Anexo opcional posterior: sentencesState, nlp-service agnóstico y SentenceReconciler async.

  ## APIs e interfaces públicas

  - ClauseNode.attrs: clauseId, clauseType, locked, inheritedFrom, provenanceSummary.
  - ArticleNode.attrs: articleId, articleNumber, title.
  - ProvenanceEvent: unión estable con al menos clause_inserted, clause_edited, clause_replaced, evaluation_attached, justification_added, external_edit_detected.
  - IKnowledgeAdapter: búsqueda/lectura de cláusulas, reglas aplicables, contrato padre y templates; todo async y versionado.
  - Evaluation, PlaybookRule, ContractContext y ContractSnapshot: tipos públicos del motor de reglas; RuleEngine.evaluate() es puro y sin IO.
  - Cada paquete nuevo nace con MANIFEST.json declarando exports estables, tipos estables, plugin keys y dependencias permitidas.

  ## Plan de pruebas

  - Round-trip estructural: articleId y clauseId sobreviven parse -> save -> reload -> Word reimport.
  - Persistencia: contractGraph.xml serializa y rehidrata el log sin pérdida; edición externa genera external_edit_detected.
  - Reglas: 5 reglas piloto con casos pass/warn/fail, conflicto MSA↔WO y benchmark del worker sobre documento largo.
  - UX funcional: cargar template, insertar cláusula de biblioteca, ver provenance + evaluación, guardar .docx, reabrir y reconstruir estado completo.
  - Anexo opcional: editar una cláusula la deja dirty, el reconciler corre async, y una caída del NLP no bloquea ni edición ni guardado.

  ## Supuestos y defaults

  - Wave 1 cierra con MockKnowledgeAdapter integrado; la conexión al KB real queda para la siguiente ola.
  - No entra generación LLM ni loop completo de propuestas en esta entrega.
  - La unidad semántica obligatoria de Wave 1 es la cláusula; la oración queda diferida al anexo async opcional.
  - El fork debe mantenerse delgado y cercano a upstream; toda lógica de procurement vive fuera del kernel.
