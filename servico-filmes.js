const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');

const app = express();
const PORT = process.env.PORT || 3003;
const CHAVE_INTERNA_GATEWAY = process.env.GATEWAY_SECRET || 'segredo-gateway-filmes-2026';

app.use(cors());
app.use(express.json());

// Conexão com o MongoDB Atlas (mesmo banco SenaiBackend, collection 'filmes')
mongoose.connect(process.env.MONGO_URI, {
    dbName: 'SenaiBackend'
})
.then(() => console.log('Conectado ao MongoDB Atlas (Banco: SenaiBackend | Collection: filmes)'))
.catch(err => console.error('Erro ao conectar no MongoDB:', err));

const filmeSchema = new mongoose.Schema({
    titulo: { type: String, required: true },
    diretor: { type: String, required: true },
    anoLancamento: { type: Number, required: true },
    genero: { type: String, required: true },
    duracaoMinutos: { type: Number, required: true },
    sinopse: { type: String, required: true }
}, { 
    collection: 'filmes',
    versionKey: false 
});

const Filme = mongoose.model('Filme', filmeSchema);

// Middleware de Segurança: Bloqueia acessos diretos que não venham do Gateway
app.use((req, res, next) => {
    const chaveRecebida = req.headers['x-gateway-secret'];
    if (chaveRecebida !== CHAVE_INTERNA_GATEWAY) {
        return res.status(403).json({
            erro: 'Acesso negado. Este microsserviço responde apenas ao API Gateway.'
        });
    }
    next();
});

async function validarRegrasNegocio(dados, idIgnorar = null) {
    const { titulo, diretor, anoLancamento, genero, duracaoMinutos, sinopse } = dados;

    if (!titulo || !diretor || !anoLancamento || !genero || !duracaoMinutos || !sinopse) {
        return 'Todos os campos (titulo, diretor, anoLancamento, genero, duracaoMinutos, sinopse) são obrigatórios.';
    }

    const anoAtual = new Date().getFullYear();
    const anoMaximo = anoAtual + 2;
    if (anoLancamento < 1895 || anoLancamento > anoMaximo) {
        return `Ano de lançamento inválido. Deve estar entre 1895 e ${anoMaximo}.`;
    }

    if (duracaoMinutos <= 5) {
        return 'A duração do filme deve ser maior que 5 minutos.';
    }

    const filtro = {
        titulo: { $regex: new RegExp(`^${titulo.trim()}$`, 'i') },
        anoLancamento: Number(anoLancamento)
    };
    if (idIgnorar) filtro._id = { $ne: idIgnorar };

    const duplicado = await Filme.findOne(filtro);
    if (duplicado) {
        return 'Já existe um filme cadastrado com este mesmo título e ano de lançamento.';
    }

    return null;
}

// ==========================================
// ROTAS CRUD DE FILMES
// ==========================================

app.post('/filmes', async (req, res) => {
    try {
        const erroValidacao = await validarRegrasNegocio(req.body);
        if (erroValidacao) return res.status(400).json({ erro: erroValidacao });

        const novoFilme = await Filme.create({
            titulo: req.body.titulo,
            diretor: req.body.diretor,
            anoLancamento: Number(req.body.anoLancamento),
            genero: req.body.genero,
            duracaoMinutos: Number(req.body.duracaoMinutos),
            sinopse: req.body.sinopse
        });

        res.status(201).json(novoFilme);
    } catch (error) {
        res.status(500).json({ erro: 'Erro interno ao cadastrar filme.' });
    }
});

app.get('/filmes', async (req, res) => {
    try {
        const filmes = await Filme.find();
        res.status(200).json(filmes);
    } catch (error) {
        res.status(500).json({ erro: 'Erro interno ao listar filmes.' });
    }
});

app.get('/filmes/:id', async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({ erro: 'ID inválido.' });
        }
        const filme = await Filme.findById(req.params.id);
        if (!filme) return res.status(404).json({ erro: 'Filme não encontrado.' });

        res.status(200).json(filme);
    } catch (error) {
        res.status(500).json({ erro: 'Erro interno ao buscar filme.' });
    }
});

app.put('/filmes/:id', async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({ erro: 'ID inválido.' });
        }
        const erroValidacao = await validarRegrasNegocio(req.body, req.params.id);
        if (erroValidacao) return res.status(400).json({ erro: erroValidacao });

        const filmeAtualizado = await Filme.findByIdAndUpdate(
            req.params.id,
            {
                titulo: req.body.titulo,
                diretor: req.body.diretor,
                anoLancamento: Number(req.body.anoLancamento),
                genero: req.body.genero,
                duracaoMinutos: Number(req.body.duracaoMinutos),
                sinopse: req.body.sinopse
            },
            { new: true }
        );

        if (!filmeAtualizado) return res.status(404).json({ erro: 'Filme não encontrado.' });
        res.status(200).json(filmeAtualizado);
    } catch (error) {
        res.status(500).json({ erro: 'Erro interno ao atualizar filme.' });
    }
});

app.delete('/filmes/:id', async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({ erro: 'ID inválido.' });
        }
        const filmeRemovido = await Filme.findByIdAndDelete(req.params.id);
        if (!filmeRemovido) return res.status(404).json({ erro: 'Filme não encontrado.' });

        res.status(200).json({ mensagem: 'Filme removido com sucesso.' });
    } catch (error) {
        res.status(500).json({ erro: 'Erro interno ao remover filme.' });
    }
});

app.listen(PORT, '0.0.0.0', () => {
    console.log(`Microsserviço de Filmes rodando na porta ${PORT}`);
});
