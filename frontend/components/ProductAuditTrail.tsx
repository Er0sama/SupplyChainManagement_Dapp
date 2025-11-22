'use client';

import { useState, useEffect } from 'react';
import { Search, Clock, User, ArrowRightLeft, ShoppingBag, Package as PackageIcon } from 'lucide-react';
import * as contract from '@/lib/contract';

interface AuditEvent {
  type: 'ProductRegistered' | 'ProductOwnershipTransferred' | 'ProductPurchased';
  productId: string;
  timestamp: string;
  from?: string;
  to?: string;
  name?: string;
  buyer?: string;
  blockNumber: number;
  transactionHash: string;
}

export default function ProductAuditTrail() {
  const [productId, setProductId] = useState('');
  const [events, setEvents] = useState<AuditEvent[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const loadAuditTrail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!productId) return;

    try {
      setLoading(true);
      setError('');

      const { provider } = await contract.getProviderAndSigner();
      const contractInstance = await contract.getContract(false);

      const allEvents: AuditEvent[] = [];
      const prodId = parseInt(productId);

      // Get current block number
      const currentBlock = await provider.getBlockNumber();
      // Look back 50,000 blocks (approximately 1-2 days on Polygon Amoy)
      // Even with indexed productId, querying from block 0 can timeout on public RPCs
      const fromBlock = Math.max(0, currentBlock - 50000);

      console.log(`Searching events from block ${fromBlock} to ${currentBlock}`);

      // productId is now indexed! We can filter directly on the blockchain
      // This is much more efficient than fetching all events

      // Get ProductRegistered events - filter by indexed productId
      const registeredFilter = contractInstance.filters.ProductRegistered(prodId);
      const registeredEvents = await contractInstance.queryFilter(registeredFilter, fromBlock, 'latest');

      for (const event of registeredEvents) {
        if ('args' in event) {
          const block = await provider.getBlock(event.blockNumber);
          allEvents.push({
            type: 'ProductRegistered',
            productId: event.args[0].toString(),
            name: event.args[1],
            to: event.args[2],
            timestamp: new Date((block?.timestamp || 0) * 1000).toLocaleString(),
            blockNumber: event.blockNumber,
            transactionHash: event.transactionHash
          });
        }
      }

      // Get ProductOwnershipTransferred events - filter by indexed productId
      const ownershipFilter = contractInstance.filters.ProductOwnershipTransferred(prodId);
      const ownershipEvents = await contractInstance.queryFilter(ownershipFilter, fromBlock, 'latest');

      for (const event of ownershipEvents) {
        if ('args' in event) {
          const block = await provider.getBlock(event.blockNumber);
          allEvents.push({
            type: 'ProductOwnershipTransferred',
            productId: event.args[0].toString(),
            from: event.args[1],
            to: event.args[2],
            timestamp: new Date((block?.timestamp || 0) * 1000).toLocaleString(),
            blockNumber: event.blockNumber,
            transactionHash: event.transactionHash
          });
        }
      }

      // Get ProductPurchased events - filter by indexed productId
      const purchasedFilter = contractInstance.filters.ProductPurchased(prodId);
      const purchasedEvents = await contractInstance.queryFilter(purchasedFilter, fromBlock, 'latest');

      for (const event of purchasedEvents) {
        if ('args' in event) {
          const block = await provider.getBlock(event.blockNumber);
          allEvents.push({
            type: 'ProductPurchased',
            productId: event.args[0].toString(),
            buyer: event.args[1],
            timestamp: new Date((block?.timestamp || 0) * 1000).toLocaleString(),
            blockNumber: event.blockNumber,
            transactionHash: event.transactionHash
          });
        }
      }

      // Sort by block number
      allEvents.sort((a, b) => a.blockNumber - b.blockNumber);

      if (allEvents.length === 0) {
        setError(`No events found for Product ID ${prodId} in the last 50,000 blocks (~1-2 days). Product may be older or doesn't exist.`);
      }

      setEvents(allEvents);

    } catch (err: any) {
      setError(contract.parseContractError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-gray-900 mb-2">Product Audit Trail</h2>
        <p className="text-gray-600">View complete history of any product on the blockchain</p>
      </div>

      {/* Search Form */}
      <form onSubmit={loadAuditTrail} className="flex gap-3">
        <div className="flex-1">
          <input
            type="number"
            placeholder="Enter Product ID"
            value={productId}
            onChange={(e) => setProductId(e.target.value)}
            className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="flex items-center space-x-2 px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors"
        >
          <Search className="w-5 h-5" />
          <span>{loading ? 'Loading...' : 'Load Audit Trail'}</span>
        </button>
      </form>

      {error && (
        <div className="bg-red-50 border-l-4 border-red-500 p-4 rounded">
          <p className="text-red-700">{error}</p>
        </div>
      )}

      {/* Events Timeline */}
      {events.length > 0 && (
        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">
            Blockchain History for Product #{productId}
          </h3>
          <div className="space-y-4">
            {events.map((event, index) => (
              <EventCard key={index} event={event} isLast={index === events.length - 1} />
            ))}
          </div>
        </div>
      )}

      {!loading && events.length === 0 && productId && !error && (
        <div className="text-center py-12 bg-gray-50 rounded-lg">
          <PackageIcon className="w-16 h-16 text-gray-400 mx-auto mb-4" />
          <p className="text-gray-600">No events found for this product</p>
        </div>
      )}
    </div>
  );
}

function EventCard({ event, isLast }: { event: AuditEvent; isLast: boolean }) {
  const getEventIcon = () => {
    switch (event.type) {
      case 'ProductRegistered':
        return <PackageIcon className="w-5 h-5 text-green-600" />;
      case 'ProductOwnershipTransferred':
        return <ArrowRightLeft className="w-5 h-5 text-blue-600" />;
      case 'ProductPurchased':
        return <ShoppingBag className="w-5 h-5 text-purple-600" />;
    }
  };

  const getEventColor = () => {
    switch (event.type) {
      case 'ProductRegistered':
        return 'bg-green-50 border-green-200';
      case 'ProductOwnershipTransferred':
        return 'bg-blue-50 border-blue-200';
      case 'ProductPurchased':
        return 'bg-purple-50 border-purple-200';
    }
  };

  const formatAddress = (addr: string) => {
    return `${addr.substring(0, 6)}...${addr.substring(38)}`;
  };

  return (
    <div className="relative">
      {!isLast && (
        <div className="absolute left-6 top-12 bottom-0 w-0.5 bg-gray-200" />
      )}
      <div className={`${getEventColor()} border rounded-lg p-4 relative`}>
        <div className="flex items-start space-x-4">
          <div className="flex-shrink-0 w-12 h-12 rounded-full bg-white border-2 border-gray-200 flex items-center justify-center z-10">
            {getEventIcon()}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between mb-2">
              <h4 className="text-sm font-semibold text-gray-900">
                {event.type === 'ProductRegistered' && 'Product Registered'}
                {event.type === 'ProductOwnershipTransferred' && 'Ownership Transferred'}
                {event.type === 'ProductPurchased' && 'Product Purchased'}
              </h4>
              <div className="flex items-center text-xs text-gray-500">
                <Clock className="w-3 h-3 mr-1" />
                {event.timestamp}
              </div>
            </div>

            <div className="space-y-1 text-sm">
              {event.name && (
                <p className="text-gray-700">
                  <span className="font-medium">Product Name:</span> {event.name}
                </p>
              )}
              {event.from && (
                <p className="text-gray-700 flex items-center">
                  <User className="w-3 h-3 mr-1" />
                  <span className="font-medium mr-1">From:</span>
                  <code className="bg-gray-100 px-1 rounded">{formatAddress(event.from)}</code>
                </p>
              )}
              {event.to && (
                <p className="text-gray-700 flex items-center">
                  <User className="w-3 h-3 mr-1" />
                  <span className="font-medium mr-1">To:</span>
                  <code className="bg-gray-100 px-1 rounded">{formatAddress(event.to)}</code>
                </p>
              )}
              {event.buyer && (
                <p className="text-gray-700 flex items-center">
                  <User className="w-3 h-3 mr-1" />
                  <span className="font-medium mr-1">Buyer:</span>
                  <code className="bg-gray-100 px-1 rounded">{formatAddress(event.buyer)}</code>
                </p>
              )}
              <p className="text-xs text-gray-500 flex items-center space-x-2 mt-2">
                <span>Block: {event.blockNumber}</span>
                <span>•</span>
                <a
                  href={`https://amoy.polygonscan.com/tx/${event.transactionHash}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-blue-600 hover:underline"
                >
                  View on Explorer ↗
                </a>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

