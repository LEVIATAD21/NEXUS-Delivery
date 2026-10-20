# NEXUS Delivery — Checklist do backend de entregadores

> Planejamento. As telas atuais são protótipos: não recebem documentos, não verificam identidade e não ativam entregadores reais.

## Inscrição e autorização
- [ ] Permitir que uma conta de cliente solicite habilitação como entregador sem criar outra conta.
- [ ] Separar papéis autorizados do estado da inscrição: rascunho, enviada, em análise, pendente de correção, aprovada, rejeitada e suspensa.
- [ ] Validar autorização no servidor em cada endpoint; esconder telas não é controle de acesso.
- [ ] Validar CPF e telefone no servidor e evitar inscrições duplicadas.
- [ ] Permitir upload privado de PDF/JPEG/PNG com limite de tamanho, validação MIME, varredura de arquivos quando apropriado e URLs temporárias.
- [ ] Guardar somente metadados necessários e trilha de auditoria; nunca expor documentos em URLs públicas.
- [ ] Validar autenticidade de documentos digitais por processo/provedor adequado.

## Veículo
- [ ] Bicicleta: identidade, contato, endereço e contato de emergência conforme política e legislação aplicáveis.
- [ ] Moto/carro: identidade, CNH e categoria aplicável, placa e documentação do veículo.
- [ ] Registrar fotos de veículo quando necessárias à política operacional.
- [ ] Verificar vencimentos e situação documental por fonte autorizada; não inferir multas ou restrições apenas pela placa.
- [ ] Definir revalidação, expiração, contestação e revisão humana.

## Segurança durante a entrega
- [ ] Coletar localização apenas durante estados operacionais necessários, com aviso claro e controle de acesso.
- [ ] Tratar velocidade e inatividade como sinais probabilísticos; GPS impreciso não deve causar banimento automático.
- [ ] Criar alertas escalonados, confirmação de segurança, suporte e protocolo de emergência.
- [ ] Definir quando e como acionar contato de emergência, com transparência e base legal adequada.
- [ ] Criar retenção, exclusão e auditoria dos dados de localização.

## Modelo de dados sugerido
- DeliveryApplication: userId, vehicleType, status, submittedAt, reviewedAt, reviewerId e motivo de decisão.
- DeliveryVehicle: applicationId, type, plate quando aplicável, documentStatus e documentExpiry.
- DeliveryDocument: applicationId, type, privateStorageKey, status, expiresAt e reviewedAt.
- EmergencyContact: userId, name, relationship, phone e versão do aviso.
- DeliverySafetyEvent: deliveryId, eventType, occurredAt, locationAccuracy e resolutionStatus.

## Segurança e LGPD
- [ ] Criptografia em trânsito e repouso, acesso mínimo, rate limiting e monitoramento.
- [ ] Não guardar senhas, CPF completo, documentos ou biometria em logs.
- [ ] Preferir fornecedor especializado para verificação biométrica, evitando guardar imagens/modelos biométricos na NEXUS.
- [ ] Definir finalidade, base legal, retenção mínima, direitos dos titulares e resposta a incidentes com assessoria apropriada.
- [ ] Testar autorização, upload malicioso, expiração documental e acesso cruzado entre usuários.

## Critérios de aceite
A inscrição só habilita entregas após aprovação no servidor. O app exibe o estado retornado pela API; nenhuma aprovação demonstrativa deve aparecer como real. Operações devem suportar rede instável sem duplicar ações.