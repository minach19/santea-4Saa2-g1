package org.example.coaching.messaging;

import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.TransactionSystemException;
import org.springframework.transaction.support.AbstractPlatformTransactionManager;
import org.springframework.transaction.support.DefaultTransactionStatus;

/** Transactions sans base de donnees : seuls les signaux commit/rollback de Spring sont reels. */
public class TransactionFactice extends AbstractPlatformTransactionManager {

    /** Simule une base qui refuse la validation finale. */
    boolean commitImpossible;

    @Override
    protected Object doGetTransaction() {
        return new Object();
    }

    @Override
    protected void doBegin(Object transaction, TransactionDefinition definition) {
        // rien a ouvrir
    }

    @Override
    protected void doCommit(DefaultTransactionStatus status) {
        if (commitImpossible) {
            throw new TransactionSystemException("commit refuse (test)");
        }
    }

    @Override
    protected void doRollback(DefaultTransactionStatus status) {
        // rien a annuler
    }
}
