# Observações
A primeira partida 3D completou o dia, mas o console registrou 404 e atualizações repetidas no React em 8×. O HUD ultrapassava a altura de 720 px. A câmera original tinha elevação de cerca de 39° e paredes fixas. A simulação removia o cliente no pagamento.

O custo de SwiftShader atrasava o relógio no teste a 8×. O HUD agrupa até 12 passos determinísticos por chamada atrasada. A resolução interna pode cair para 70% durante atendimento lento e volta ao normal na preparação. A cena parada dispensa redesenho. A GPU Radeon via Vulkan sustentou cerca de 60 FPS na carga isolada.
Os seis cenários em docs/VALIDATION.md mostram vantagem de rotas curtas e prejuízo possível na folha premium. Nenhum parâmetro econômico foi alterado.

## Revisão de circulação
Antes, com dois atendentes aprendizes nas cinco sementes, observei 347 ocorrências de duas ou mais pessoas na mesma célula de circulação, contando cada célula uma vez por ciclo. Depois, zero nas mesmas 35 jornadas. A nova espera e a volta de atendentes após abandono baixaram o lucro da dupla em duas mesas. Os cenários e medições atualizados estão em docs/VALIDATION.md. O cache em máquinas lentas substitui a estratégia anterior de reduzir somente a resolução.
