import { PrismaClient, Role, TipoObra, StatusObra, TipoManutencao, StatusManutencao, Prioridade, FaseProjeto, StatusProjeto } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Iniciando seed...');

  // ── Usuário Admin ──────────────────────────────────────────────
  const hashedPassword = bcrypt.hashSync('mudar@123', 10);

  const admin = await prisma.user.upsert({
    where: { email: 'admin@sdusul.teresina.pi.gov.br' },
    update: {},
    create: {
      name: 'Administrador SDU Sul',
      email: 'admin@sdusul.teresina.pi.gov.br',
      password: hashedPassword,
      role: Role.ADMIN,
    },
  });
  console.log(`✅ Admin criado: ${admin.email}`);

  // ── 5 Obras de exemplo (coordenadas reais de Teresina-PI) ──────
  const obras = [
    {
      titulo: 'Pavimentação Avenida Frei Serafim',
      descricao: 'Recapeamento asfáltico e implantação de calçadas na principal avenida do centro de Teresina.',
      tipo: TipoObra.PAVIMENTACAO,
      status: StatusObra.EM_ANDAMENTO,
      endereco: 'Av. Frei Serafim, Centro',
      bairro: 'Centro',
      latitude: -5.0892,
      longitude: -42.8016,
      valor: 2850000.00,
      percentualExecutado: 45,
      dataInicio: new Date('2024-02-01'),
      previsaoFim: new Date('2024-08-30'),
    },
    {
      titulo: 'Construção de Escola Municipal no Mocambinho',
      descricao: 'Edificação de escola com 12 salas de aula, biblioteca e quadra poliesportiva.',
      tipo: TipoObra.EDIFICACAO,
      status: StatusObra.PLANEJADA,
      endereco: 'Rua das Palmeiras, Mocambinho',
      bairro: 'Mocambinho',
      latitude: -5.0421,
      longitude: -42.7938,
      valor: 4200000.00,
      percentualExecutado: 0,
      previsaoFim: new Date('2025-06-30'),
    },
    {
      titulo: 'Implantação de Ciclovia Orla do Poti',
      descricao: 'Construção de ciclovia ao longo da orla do Rio Poti, com paisagismo e iluminação.',
      tipo: TipoObra.MOBILIDADE,
      status: StatusObra.EM_ANDAMENTO,
      endereco: 'Orla do Rio Poti, Ilhotas',
      bairro: 'Ilhotas',
      latitude: -5.0912,
      longitude: -42.7874,
      valor: 1560000.00,
      percentualExecutado: 72,
      dataInicio: new Date('2024-01-15'),
      previsaoFim: new Date('2024-07-15'),
    },
    {
      titulo: 'Rede de Esgotamento Sanitário Parque Piauí',
      descricao: 'Implantação de rede coletora de esgoto e ligações domiciliares no bairro Parque Piauí.',
      tipo: TipoObra.SANEAMENTO,
      status: StatusObra.EM_LICITACAO,
      endereco: 'Bairro Parque Piauí',
      bairro: 'Parque Piauí',
      latitude: -5.1234,
      longitude: -42.8345,
      valor: 6780000.00,
      percentualExecutado: 0,
      previsaoFim: new Date('2025-12-31'),
    },
    {
      titulo: 'Reforma do Mercado do Peixe',
      descricao: 'Revitalização completa do mercado público com novas instalações elétricas, hidráulicas e cobertura.',
      tipo: TipoObra.INFRAESTRUTURA,
      status: StatusObra.CONCLUIDA,
      endereco: 'Rua Paissandu, Centro',
      bairro: 'Centro',
      latitude: -5.0878,
      longitude: -42.8031,
      valor: 980000.00,
      percentualExecutado: 100,
      dataInicio: new Date('2023-06-01'),
      dataConclusao: new Date('2024-01-30'),
    },
  ];

  for (const obra of obras) {
    await prisma.obra.create({ data: { ...obra, responsavelId: admin.id } });
  }
  console.log(`✅ 5 obras criadas`);

  // ── 3 Manutenções de exemplo ───────────────────────────────────
  const manutencoes = [
    {
      titulo: 'Buraco na Av. Miguel Rosa',
      descricao: 'Cratera de aproximadamente 2m² na pista central, risco para veículos.',
      tipo: TipoManutencao.URGENTE,
      status: StatusManutencao.PENDENTE,
      prioridade: Prioridade.ALTA,
      endereco: 'Av. Miguel Rosa, próximo ao nº 1200',
      bairro: 'Centro',
      latitude: -5.0901,
      longitude: -42.8055,
      responsavelId: admin.id,
    },
    {
      titulo: 'Lâmpada queimada — Iluminação Pública Leste',
      descricao: 'Trecho de 300m sem iluminação no período noturno na Av. João XXIII.',
      tipo: TipoManutencao.CORRETIVA,
      status: StatusManutencao.EM_ANDAMENTO,
      prioridade: Prioridade.MEDIA,
      endereco: 'Av. João XXIII, Leste',
      bairro: 'Leste',
      latitude: -5.0756,
      longitude: -42.7812,
      responsavelId: admin.id,
    },
    {
      titulo: 'Manutenção Preventiva Ponte Metálica Poti',
      descricao: 'Inspeção estrutural semestral e pintura anticorrosiva da ponte.',
      tipo: TipoManutencao.PREVENTIVA,
      status: StatusManutencao.CONCLUIDA,
      prioridade: Prioridade.BAIXA,
      endereco: 'Ponte Metálica sobre o Rio Poti',
      bairro: 'Ilhotas',
      latitude: -5.0934,
      longitude: -42.7891,
      dataConclusao: new Date('2024-03-20'),
      responsavelId: admin.id,
    },
  ];

  for (const m of manutencoes) {
    await prisma.manutencao.create({ data: m });
  }
  console.log(`✅ 3 manutenções criadas`);

  // ── 2 Projetos de exemplo ──────────────────────────────────────
  const projetos = [
    {
      titulo: 'Projeto Corredor BRT Norte-Sul',
      descricao: 'Estudo e projeto executivo do corredor de Bus Rapid Transit ligando a zona Norte à zona Sul de Teresina.',
      fase: FaseProjeto.PROJETO_BASICO,
      status: StatusProjeto.EM_ELABORACAO,
      valorEstimado: 45000000.00,
      dataEntrega: new Date('2024-12-31'),
      responsavelId: admin.id,
    },
    {
      titulo: 'Revitalização Parque da Cidade',
      descricao: 'Projeto de requalificação urbana do Parque da Cidade com novos equipamentos de lazer, academia ao ar livre e revitalização do lago.',
      fase: FaseProjeto.APROVADO,
      status: StatusProjeto.APROVADO,
      valorEstimado: 3200000.00,
      dataEntrega: new Date('2024-06-30'),
      responsavelId: admin.id,
    },
  ];

  for (const p of projetos) {
    await prisma.projeto.create({ data: p });
  }
  console.log(`✅ 2 projetos criados`);

  console.log('🎉 Seed concluído com sucesso!');
}

main()
  .catch((e) => {
    console.error('❌ Erro no seed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
